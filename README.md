# Active Cooling

Public test for BMWs with iDrive 7 and active grille shutters. Upper shutter control has been verified on one BMW G21 M340i xDrive. Other BMW models and DME variants are unverified.

## Install

In MGU Store, add the source `rspecbmw/testing123`, select the `main` branch, then install **Active Cooling**.

## Controls

**Hold open** repeatedly requests opening of the upper grille shutter while iDrive keeps the app running. **Restore OEM** hands control of that shutter back to BMW. The lower shutter stays under factory control.

The dashboard illustrates the requested action and shows when the DME acknowledges it. It does not measure physical shutter position. The DME can reject the command with `0x22` (conditions not met), after which the app stops sending open requests and attempts to restore BMW control. The underlying condition and automatic recovery after a complete iDrive or connection failure are unverified.

Unofficial community app. The app is GPL-3.0. The bundled MGU App Kit has its own MIT license in the vendor directory.
