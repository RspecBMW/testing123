'use strict';

const WIDTH = 1600;
const HEIGHT = 520;

const INK = '#101317';
const PANEL = '#191E25';
const WHITE = '#F1F3F5';
const MUTED = '#B8C2CE';
const BLUE = '#A9D0FF';
const AMBER = '#F3CB82';

function grille(cv, x, open) {
    const y = 124;
    const w = 352;
    const h = 228;
    cv.roundRect(x, y, w, h, 55, '#343E4A');
    cv.strokeRoundRect(x + 2, y + 2, w - 4, h - 4, 53, 5, '#8C9AA8');
    cv.roundRect(x + 12, y + 12, w - 24, h - 24, 42, '#080B10');

    for (let i = 0; i < 6; i++) {
        const yy = y + 33 + i * 31;
        const inset = i === 0 || i === 5 ? 41 : 23;
        const length = w - inset * 2;
        cv.roundRect(x + inset, yy, length, open ? 5 : 27, 3, open ? '#253E56' : '#26303A');
        cv.line(x + inset + 4, yy + 2, x + w - inset - 4, yy + 2, 2, open ? BLUE : '#485563');
    }
    for (let i = 0; i < 9; i++) {
        const xx = x + 43 + i * 33;
        const inset = i === 0 || i === 8 ? 35 : 21;
        cv.roundRect(xx, y + inset, 9, h - 2 * inset, 4, '#111821');
        cv.line(xx + 2, y + inset + 3, xx + 2, y + h - inset - 3, 1, '#43515E');
    }
}

function button(cv, y, label, action, selected) {
    const x = 1060, w = 460, h = 68;
    cv.roundRect(x, y, w, h, 13, selected ? BLUE : '#2A333E');
    cv.text(label, x + 28, y + 44, 27, selected ? '#142234' : WHITE, {font: 'bold'});
    if (cv.target) cv.target(x, y, w, h, action, label, 13);
}

function draw(cv, state, message, actions) {
    const open = state === 'acknowledged';
    const warning = state === 'rejected' || state === 'retrying';
    cv.clear(INK);
    cv.roundRect(44, 24, 1512, 416, 20, PANEL);

    cv.roundRect(84, 55, 22, 6, 3, '#2D91EC');
    cv.roundRect(112, 55, 22, 6, 3, '#4057BD');
    cv.roundRect(140, 55, 22, 6, 3, '#E32229');
    cv.text('Upper grille', 84, 100, 38, WHITE, {font: 'bold'});

    grille(cv, 143, open);
    grille(cv, 512, open);
    cv.text(open ? 'OPEN COMMAND ACCEPTED' : 'CLOSED ILLUSTRATION',
        504, 409, 23, open ? BLUE : MUTED, {align: 'center', font: 'bold', spacing: 2});

    cv.line(1023, 60, 1023, 404, 2, '#353F4B');
    cv.text('CONTROLS', 1060, 94, 20, MUTED, {spacing: 2});
    if (actions) {
        button(cv, 120, 'Hold open', actions.OPEN, open);
        button(cv, 208, 'Restore OEM', actions.OEM, state === 'oem');
        button(cv, 296, 'Test connection', actions.DME_TEST, false);
    } else {
        cv.text('Use the iDrive buttons below.', 1060, 165, 25, WHITE);
    }

    cv.text(message, 44, 475, 24, warning ? AMBER : WHITE);
    cv.text('Illustration only. Physical position is not measured.', 44, 507, 18, MUTED);
    cv.text('GitHub: rspecbmw/testing123', 1556, 507, 18, MUTED, {align: 'right'});
    return cv;
}

module.exports = { WIDTH, HEIGHT, draw };
