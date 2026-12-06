# Webcam eye tracking with Saccade.js

A single-component JATOS example using jsPsych 8 and Saccade.js 1.0.
Import the .jzip directly into JATOS and run the study.

- Requires a desktop/laptop, webcam, HTTPS or localhost, and internet access
  for CDN-hosted JavaScript, WASM and model assets.
- Uses the Saccade.js preview, calibration, validation, extension and catch-up
  plugins. A live gaze dot demonstrates real-time tracking; the final plot
  maps recorded gaze estimates to the four displayed targets.
- The jsPsych JSON array is sent via jatos.endStudy. Gaze task rows
  have phase=gaze, target_percent, target_index, viewport dimensions,
  saccade_data (x/y viewport pixels, t in milliseconds), saccade_targets,
  and saccade_timing. Validation rows contain calibration quality measures.
- No video or photos are deliberately transmitted to JATOS. Gaze data can be
  sensitive; real studies should have suitable participant consent and safeguards.
- No display/camera latency correction is performed for this simple spatial demo.
  Do not use the example to infer precise saccade latency. Pilot the accuracy and
  sample rate on intended devices before using it for actual research.

Documentation: https://saccade.jspsych.org/ and https://www.jatos.org/jsPsych-and-JATOS

The demo loads dependencies from CDNs; for a production study consider hosting
the dependencies and model assets locally and testing browser compatibility.
