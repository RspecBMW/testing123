'use strict';

const WIDTH = 1600;
const HEIGHT = 520;

const INK = '#101317';
const PANEL = '#191E25';
const WHITE = '#F1F3F5';
const MUTED = '#B8C2CE';
const BLUE = '#A9D0FF';
const AMBER = '#F3CB82';

// One half of the G21-inspired grille, from the top edge to the lower lip.
const RIM = [
    [0, 76, 329], [12, 31, 349], [33, 7, 359], [64, 0, 362],
    [128, 24, 356], [170, 61, 349], [195, 115, 332], [203, 160, 300],
];

function outline(cv, x, y, mirrored, scale, color) {
    const center = 181;
    const px = v => x + center + (mirrored ? -1 : 1) * (v - center) * scale;
    const py = v => y + 101 + (v - 101) * scale;
    for (let i = 1; i < RIM.length; i++) {
        const [top, left, right] = RIM[i - 1];
        const [bottom, nextLeft, nextRight] = RIM[i];
        const points = [
            [px(left), py(top)], [px(right), py(top)],
            [px(nextRight), py(bottom)], [px(nextLeft), py(bottom)],
        ];
        cv.quad(mirrored ? points.reverse() : points, color);
    }
}

function grille(cv, x, mirrored, open) {
    const y = 131;
    outline(cv, x, y, mirrored, 1, '#9EACB9');
    outline(cv, x, y, mirrored, 0.96, '#536170');
    outline(cv, x, y, mirrored, 0.9, '#080B10');

    const bladeWidth = open ? 6 : 29;
    const blades = [
        [51, 60, 110], [83, 37, 143], [115, 28, 166], [147, 27, 180],
        [179, 24, 181], [211, 24, 181], [243, 24, 181],
        [275, 24, 178], [307, 24, 165], [332, 45, 136],
    ];
    for (const [offset, top, bottom] of blades) {
        const center = x + (mirrored ? 362 - offset : offset);
        const width = Math.min(bladeWidth, offset === 332 ? 20 : 29);
        const left = center - width / 2;
        cv.roundRect(left, y + top, width, bottom - top, 3, open ? '#38546D' : '#26303A');
        cv.line(left + 2, y + top + 3, left + 2, y + bottom - 3, 1, open ? BLUE : '#485563');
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

    grille(cv, 134, false, open);
    grille(cv, 507, true, open);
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
    cv.text('GitHub: rspecbmw/testing123', 1556, 507, 18, MUTED, {align: 'right'});
    return cv;
}

module.exports = { WIDTH, HEIGHT, draw };
