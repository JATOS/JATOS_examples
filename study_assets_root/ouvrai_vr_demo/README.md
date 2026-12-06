# VR Target Touch

Touch three spheres in a headset or click them in the mouse preview. This
single-component JATOS example demonstrates WebXR controller input and saving
a small JSON result.

## Run

Import the .jzip in JATOS. For immersive VR, create a study link (for example,
General Multiple) and open it directly in a WebXR headset browser over HTTPS.
Select **Enter VR**. Look straight ahead when entering. Move either tracked
controller so its white tip touches the colored sphere, then press that
controller's trigger. The demo exits VR automatically after the third hit.

Use **Try with a mouse** to click through the same targets on a computer with
WebGL 2. Both modes save a JATOS result at the end. No Firebase setup is needed.

## Source and results

`demo.js` contains the whole demo. The WebXR branch places the targets relative
to the initial headset view and checks the distance from the controller tip on
a trigger press. The preview branch uses a ray cast from the mouse position.

The component result is JSON. For example, the first entry of a VR run might
look like this:

```json
{
  "mode": "vr",
  "hits": [
    {"target": 1, "elapsedMs": 1234, "handedness": "right"}
  ]
}
```

A complete result has three hits. Mouse results use `"mode": "mouse"` and omit
`handedness`. `elapsedMs` is the time from showing the target to registering a
hit. It is included to demonstrate result collection.

## Attribution

Adapted from the [Ouvrai vr-gen template](https://github.com/EvanCesanek/Ouvrai/tree/5b5ca35/templates/vr-gen)
by Evan Cesanek and the Wolpert Lab at Columbia University's Zuckerman
Institute. Upstream copyright 2023 Columbia University. This adaptation keeps
the controller-tip overlap and trigger interaction and replaces the task
sequence, graphics, and Firebase workflow with a short JATOS demo.

This example is distributed under GPL-3.0-or-later (see LICENSE). The included
Three.js 0.183.2 files are MIT-licensed (see vendor/THREE-LICENSE.txt).
