/* JATOS example: webcam eye tracking with Saccade.js and jsPsych 8. */
const display = document.getElementById("experiment");
const colors = ["#087c85", "#d05b26", "#7557bb", "#2366c1"];
const positions = [[25, 30], [75, 30], [75, 70], [25, 70]];
let eyeTracking;
let finishing = false;

function releaseCamera() {
    try { eyeTracking?.dispose(); } catch (error) { console.warn(error); }
    eyeTracking = null;
    // Also release streams attached to any preview video.
    document.querySelectorAll("video").forEach(video => {
        video.srcObject?.getTracks?.().forEach(track => track.stop());
    });
}

function showError(error) {
    releaseCamera();
    console.error(error);
    display.replaceChildren();
    const message = document.createElement("p");
    message.textContent = "The eye-tracking demo could not continue: " + error.message;
    display.append(message);
    const button = document.createElement("button");
    button.textContent = "End study";
    button.onclick = () => jatos.abortStudy();
    display.append(button);
}

function start() {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        throw new Error("A desktop or laptop webcam and HTTPS (or localhost) are required.");
    }

    const jsPsych = initJsPsych({
        display_element: display,
        extensions: [{ type: jsPsychExtensionSaccade, params: { mode: "live" } }],
        on_finish: async () => {
            releaseCamera();
            if (finishing) return;
            finishing = true;
            const results = jsPsych.data.get().json();
            // JATOS stores the complete jsPsych JSON array and concludes the run.
            try {
                await jatos.endStudy(results);
            } catch (error) {
                showError(error);
            }
        }
    });

    eyeTracking = jsPsych.extensions.saccade;
    window.addEventListener("pagehide", releaseCamera, { once: true });

    const instructions = (html, button = "Continue") => ({
        type: jsPsychHtmlButtonResponse, stimulus: html, choices: [button]
    });

    const timeline = [
        instructions(`<div class="intro">
            <p class="eyebrow">JATOS example study · Saccade.js</p>
            <h1>Eye tracking with your webcam</h1>
            <p>This short demonstration estimates where you are looking on your screen.
            You will calibrate the tracker, check its accuracy and look at four targets.</p>
            <p>Use a laptop or desktop with a webcam, good lighting and a stable head position.
            Do not resize the browser or move it to another monitor during the demo.</p>
            <p>When you continue, your browser will ask for camera permission.
            The camera images are processed in your browser. This example submits
            gaze estimates and trial data to JATOS, not video or photographs.
            Libraries and model files are downloaded from external CDNs.</p>
            <p>Participation is voluntary; close the browser tab at any time to stop.</p>
        </div>`, "Allow camera & start"),
        { type: jsPsychSaccadePreview },
        instructions("<h1>Calibration</h1><p>Keep your head still and follow each dot with your eyes.</p>"),
        { type: jsPsychSaccadeCalibrate },
        instructions("<h1>Validation</h1><p>Repeat the same procedure with a new set of dots to check tracking accuracy.</p>"),
        { type: jsPsychSaccadeValidate, show_validation_data: true },
        instructions("<h1>Look at the targets</h1><p>Four rings will appear one at a time. Look at the center of each until it disappears.</p>"),
    ];

    // Only the four target trials opt in to recording via the extension.
    jsPsych.randomization.shuffle(positions.map((point, index) => ({ point, index })))
        .forEach(({ point: [x, y], index }) => {
            timeline.push({
                type: jsPsychHtmlKeyboardResponse,
                stimulus: '<div class="fixation">+</div>',
                choices: "NO_KEYS", trial_duration: 700,
                data: { phase: "fixation" }
            }, {
                type: jsPsychHtmlKeyboardResponse,
                stimulus: `<div class="target" id="gaze-target" style="left:${x}vw;top:${y}vh"></div>`,
                choices: "NO_KEYS", trial_duration: 2200,
                extensions: [{ type: jsPsychExtensionSaccade, params: { targets: ["#gaze-target"] } }],
                data: { phase: "gaze", target_index: index, target_percent: [x, y] },
                on_start: trial => {
                    trial.data.viewport_width = innerWidth;
                    trial.data.viewport_height = innerHeight;
                }
            });
        });

    // In deferred mode, gaze estimates may be completed after a trial ends.
    timeline.push({
        type: jsPsychHtmlButtonResponse,
        stimulus: "<h1>See your gaze live</h1><p>Move your eyes around the screen. The moving dot shows where the tracker thinks you are looking.</p><p>Keep your head still for the best results.</p>",
        choices: ["Show my recorded gaze"],
        on_load: () => eyeTracking.showPredictions(),
        on_finish: () => eyeTracking.hidePredictions()
    }, { type: jsPsychSaccadeCatchUp }, {
        type: jsPsychHtmlButtonResponse,
        stimulus: () => {
            releaseCamera();
            return renderSummary(jsPsych.data.get().filter({ phase: "gaze" }).values());
        },
        choices: ["Submit results & finish"]
    });

    jsPsych.run(timeline).catch(showError);
}

// Draw a compact viewport map: small points = gaze, rings = target positions.
function renderSummary(trials) {
    let points = "";
    let markers = "";
    let count = 0;
    const first = trials[0];
    const width = 660;
    const height = first ? Math.max(180, Math.min(500, width * first.viewport_height / first.viewport_width)) : 370;
    for (const trial of trials) {
        const color = colors[trial.target_index];
        const [tx, ty] = trial.target_percent;
        const w = trial.viewport_width;
        const h = trial.viewport_height;
        for (const sample of trial.saccade_data || []) {
            if (!Number.isFinite(sample.x) || !Number.isFinite(sample.y)) continue;
            count++;
            points += `<circle cx="${(sample.x / w * width).toFixed(2)}" cy="${(sample.y / h * height).toFixed(2)}" r="3" fill="${color}" opacity=".35"/>`;
        }
        markers += `<circle cx="${tx / 100 * width}" cy="${ty / 100 * height}" r="9" stroke="${color}" stroke-width="3" fill="none"/>`;
    }
    return `<h1>Your gaze estimates</h1>
        <p>Recorded gaze samples: <strong>${count}</strong></p>
        <svg class="plot" viewBox="0 0 ${width} ${height}" role="img" aria-label="Scatter plot of gaze estimates and target locations">
            ${points}${markers}
        </svg>
        <p class="note">Rings show intended target locations; smaller dots show estimated gaze in the matching color.
        Points outside the viewport are clipped. ${count === 0 ? "No usable gaze was recorded; check camera positioning and calibration." : ""}
        This is a demonstration, not a validated measure of eye movements.</p>`;
}

jatos.onLoad(() => {
    try { start(); } catch (error) { showError(error); }
});
