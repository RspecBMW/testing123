'use strict';

const mgu = require('./kit/mgu');
const { Diag, replyTo, hex } = require('./kit/diag');
const { WIDTH, HEIGHT, draw } = require('./dashboard');

const DME = 0x12;
const FLAPS = [0x13, 0x14];
const UPPER_CANDIDATE = FLAPS[0];
const REFRESH_MS = 1000;
const REQUEST_TIMEOUT_MS = 1200;
const RELEASE_TIMEOUT_MS = 2500;
const RELEASE_ATTEMPTS = 3;

mgu.run({
    start(ctx) {
        const { ui, signals, log } = ctx;
        let link;
        let busy = false;
        let cancelled = false;
        let endHold;
        let releaseUnconfirmed = false;

        let view = { mode: 'unknown', message: 'Select Hold open or Restore OEM.' };
        let painted;

        function status(message, mode = view.mode) {
            view = { mode, message };
        }

        ctx.loop('MAIN', 4, async () => {
            if (painted === view) return;
            const frame = view;
            await ui.image('MAIN_GFX', draw(ctx.canvas(WIDTH, HEIGHT), frame.mode, frame.message));
            painted = frame;
        });
        ctx.onLayout(() => { painted = undefined; });
        ui.onVisible((screen, shown) => {
            if (screen === 'MAIN' && shown) painted = undefined;
        });

        async function request(service, params, timeoutMs = REQUEST_TIMEOUT_MS) {
            if (!link || !link.p) link = await new Diag(signals, log).init();
            if (!link.available) throw new Error('Diagnostic connection unavailable');
            return link.physical(DME, service, params, timeoutMs,
                replyTo(service, params),
                { hardTimeoutMs: timeoutMs, callTimeoutMs: timeoutMs, maxRetries: 0 });
        }

        async function control(flap, params, timeoutMs) {
            const response = await request(0x2F, [0x60, flap].concat(params), timeoutMs);
            if (response && response[0] === 0x6F && response[1] === 0x60
                && response[2] === flap && response[3] === params[0]) return true;
            if (response && response[0] === 0x7F && response[1] === 0x2F) {
                const error = new Error('Command rejected (0x' + hex(response[2]) + ')');
                error.dmeRejected = true;
                throw error;
            }
            return false;
        }

        async function release(flaps = FLAPS) {
            let pending = flaps.slice();
            for (let attempt = 0; attempt < RELEASE_ATTEMPTS && pending.length; attempt++) {
                const unconfirmed = [];
                for (const flap of pending) {
                    try {
                        if (!await control(flap, [0x00], RELEASE_TIMEOUT_MS)) unconfirmed.push(flap);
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
            let message = 'Hold open stopped';
            status('Sending open commands to the DME.', 'sending');
            let lastStatus;
            try {
                while (!cancelled) {
                    const missing = [];
                    for (const flap of FLAPS) {
                        if (cancelled) break;
                        try {
                            if (!await control(flap, [0x03, 0x00, 0x64])) missing.push('0x60' + hex(flap));
                        } catch (error) {
                            if (error.dmeRejected) throw new Error('Open 0x60' + hex(flap) + ': ' + error.message);
                            missing.push('0x60' + hex(flap));
                            log.warn('Retrying open 0x60' + hex(flap) + ': ' + error.message);
                        }
                    }
                    if (cancelled) break;
                    const current = missing.length ? 'Retrying open: communication interrupted for ' + missing.join(', ')
                        : 'Hold open: commands acknowledged';
                    if (lastStatus !== current) {
                        lastStatus = current;
                        status(current, missing.length ? 'retrying' : 'acknowledged');
                    }
                    await new Promise((resolve) => {
                        const timer = setTimeout(() => endHold(), REFRESH_MS);
                        endHold = () => { clearTimeout(timer); endHold = null; resolve(); };
                    });
                }
            } catch (error) {
                log.warn('Hold open: ' + error);
                message = error.message;
            } finally {
                status('Returning control to BMW.', 'restoring');
                message += await release() ? ' / OEM confirmed' : ' / OEM NOT confirmed';
                busy = false;
            }
            return status(message, releaseUnconfirmed ? 'unknown' : 'oem');
        });

        ui.onClick('TEST_UPPER', async () => {
            if (busy) return;
            if (releaseUnconfirmed) return status('OEM not confirmed. Restore BMW control first.');
            busy = true;
            cancelled = false;
            let message;
            try {
                status('Watch which shutter moves.', 'upperTest');
                const acknowledged = await control(UPPER_CANDIDATE, [0x03, 0x00, 0x64]);
                message = acknowledged ? 'Single open command acknowledged' : 'No acknowledgement';
                if (acknowledged && !cancelled) {
                    await new Promise(resolve => {
                        const timer = setTimeout(() => endHold(), 2000);
                        endHold = () => { clearTimeout(timer); endHold = null; resolve(); };
                    });
                }
            } catch (error) {
                message = error.message;
            } finally {
                const restored = await release([UPPER_CANDIDATE]);
                status(message + (restored ? ' / OEM confirmed' : ' / OEM NOT confirmed'),
                    restored ? 'oem' : 'unknown');
                busy = false;
            }
        });

        ui.onClick('OEM', async () => {
            cancel();
            if (busy) return;
            busy = true;
            try {
                status('Returning control to BMW.', 'restoring');
                const restored = await release();
                status(restored ? 'OEM confirmed by DME' : 'OEM NOT confirmed', restored ? 'oem' : 'unknown');
            } finally {
                busy = false;
            }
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
