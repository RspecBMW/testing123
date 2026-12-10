'use strict';

const mgu = require('./kit/mgu');
const { Diag, replyTo, hex } = require('./kit/diag');
const { WIDTH, HEIGHT, draw } = require('./dashboard');

const DME = 0x12;
const UPPER_SHUTTER = 0x13;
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
        const actions = {};

        function status(message, mode = view.mode) {
            view = { mode, message };
        }

        ctx.loop('MAIN', 4, async () => {
            if (painted === view) return;
            const frame = view;
            await ui.image('MAIN_GFX', draw(ctx.canvas(WIDTH, HEIGHT), frame.mode, frame.message, ctx.display.own() ? actions : null));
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
                const error = new Error(response[2] === 0x22 ? 'DME conditions not met (0x22)' : 'Command rejected (0x' + hex(response[2]) + ')');
                error.dmeRejected = true;
                throw error;
            }
            return false;
        }

        async function release() {
            for (let attempt = 1; attempt <= RELEASE_ATTEMPTS; attempt++) {
                try {
                    if (await control(UPPER_SHUTTER, [0x00], RELEASE_TIMEOUT_MS)) {
                        releaseUnconfirmed = false;
                        return true;
                    }
                } catch (error) {
                    log.warn('OEM return: ' + error);
                }
                if (attempt < RELEASE_ATTEMPTS) await new Promise(resolve => setTimeout(resolve, 300));
            }
            releaseUnconfirmed = true;
            return false;
        }

        function cancel() {
            cancelled = true;
            if (endHold) endHold();
        }

        actions.OPEN = async () => {
            if (busy) return;
            if (releaseUnconfirmed) return status('OEM not confirmed. Restore BMW control first.');
            busy = true;
            cancelled = false;
            let message = 'Hold open stopped';
            let rejected = false;
            const startedAt = Date.now();
            status('Sending upper shutter open command.', 'sending');
            let lastStatus;
            try {
                while (!cancelled) {
                    let acknowledged = false;
                    try {
                        acknowledged = await control(UPPER_SHUTTER, [0x03, 0x00, 0x64]);
                    } catch (error) {
                        if (error.dmeRejected) throw error;
                        log.warn('Retrying upper shutter: ' + error.message);
                    }
                    if (cancelled) break;
                    const current = acknowledged ? 'Upper shutter: open command acknowledged'
                        : 'Retrying upper shutter: communication interrupted';
                    if (lastStatus !== current) {
                        lastStatus = current;
                        status(current, acknowledged ? 'acknowledged' : 'retrying');
                    }
                    await new Promise((resolve) => {
                        const timer = setTimeout(() => endHold(), REFRESH_MS);
                        endHold = () => { clearTimeout(timer); endHold = null; resolve(); };
                    });
                }
            } catch (error) {
                log.warn('Hold open: ' + error);
                rejected = Boolean(error.dmeRejected);
                message = error.message + ' after ' + Math.round((Date.now() - startedAt) / 1000) + ' s';
            } finally {
                status('Returning control to BMW.', 'restoring');
                message += await release() ? ' / OEM confirmed' : ' / OEM NOT confirmed';
                busy = false;
            }
            return status(message, rejected ? 'rejected' : releaseUnconfirmed ? 'unknown' : 'oem');
        };

        actions.OEM = async () => {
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
        };

        actions.DME_TEST = async () => {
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
        };

        for (const id of Object.keys(actions)) {
            ui.onClick(id, actions[id]);
            ctx.hideButton(id);
        }
    },
});
