'use strict';

const WIDTH = 1600;
const HEIGHT = 520;

const COLORS = {
    background: '#101317',
    panel: '#181D23',
    inset: '#090D12',
    edge: '#353F4B',
    text: '#F1F3F5',
    muted: '#BBC3CD',
    blue: '#A9D0FF',
    amber: '#F3CB82',
    red: '#E32229',
};

function shutter(cv, x, name, upper, state) {
    const y = 116;
    const accent = state === 'acknowledged' ? COLORS.blue : COLORS.muted;
    cv.roundRect(x, y, 744, 310, 18, COLORS.panel);
    cv.text(name, x + 32, y + 49, 30, COLORS.text, { font: 'bold' });

    const width = upper ? 470 : 530;
    const left = x + (744 - width) / 2;
    const top = y + 79;
    cv.roundRect(left, top, width, 134, 20, COLORS.edge);
    cv.roundRect(left + 3, top + 3, width - 6, 128, 17, COLORS.inset);
    if (state === 'acknowledged') {
        for (let i = 0; i < 5; i++) {
            cv.roundRect(left + 26, top + 18 + i * 22, width - 52, 4, 2, '#395D7E');
            cv.line(left + 45, top + 18 + i * 22, left + width - 45, top + 18 + i * 22, 2, COLORS.blue);
        }
    } else {
        for (let i = 0; i < 5; i++) {
            cv.line(left + 27, top + 18 + i * 23, left + width - 27, top + 18 + i * 23, 2, COLORS.edge);
        }
        cv.text('?', x + 372, top + 88, 52, COLORS.muted, { align: 'center', font: 'bold' });
    }
    cv.text(state === 'acknowledged' ? 'OPEN COMMAND ACCEPTED' : state === 'automatic' ? 'BMW CONTROL' : 'POSITION UNKNOWN',
        x + 372, y + 258, 22, accent, { align: 'center', font: 'bold', spacing: 2 });
}

function draw(cv, state, message) {
    cv.clear(COLORS.background);
    cv.roundRect(44, 37, 25, 7, 3, '#2D91EC');
    cv.roundRect(75, 37, 25, 7, 3, '#4057BD');
    cv.roundRect(106, 37, 25, 7, 3, COLORS.red);
    const heading = {
        oem: 'BMW control',
        sending: 'Requesting open',
        acknowledged: 'Hold open',
        retrying: 'Retrying open',
        restoring: 'Restoring BMW control',
        unknown: 'Control status unknown',
    };
    cv.text(heading[state], 44, 90, 43, COLORS.text, { font: 'bold' });
    cv.text('GRILLE SHUTTERS', 1556, 80, 20, COLORS.muted, { align: 'right', spacing: 2 });
    shutter(cv, 44, 'Upper shutter', true, state);
    shutter(cv, 812, 'Lower shutter', false, 'automatic');
    cv.text(message, 44, 466, 24, state === 'unknown' || state === 'retrying' ? COLORS.amber : COLORS.text);
    cv.text('Command display only. Physical position is not measured.', 44, 502, 18, COLORS.muted);
    cv.text('GitHub: rspecbmw/testing123', 1556, 502, 18, COLORS.muted, { align: 'right' });
    return cv;
}

module.exports = { WIDTH, HEIGHT, draw };
