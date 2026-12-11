"use strict";

const provider = document.body.dataset.provider;
const output = document.getElementById("output");
const status = document.getElementById("status");
const buttons = [...document.querySelectorAll("button[data-action]")];
const objectUrls = [];
const value = id => document.getElementById(id).value.trim();

function showText(title, text) {
    const card = document.createElement("section");
    card.className = "card";
    const heading = document.createElement("h3");
    heading.textContent = title;
    const content = document.createElement("pre");
    content.textContent = typeof text === "string" ? text : JSON.stringify(text, null, 2);
    card.append(heading, content);
    output.prepend(card);
}

function clearOutput() {
    output.replaceChildren();
    objectUrls.splice(0).forEach(url => URL.revokeObjectURL(url));
}

function showMedia(blob, type) {
    const url = URL.createObjectURL(blob);
    objectUrls.push(url);
    const card = document.createElement("section");
    card.className = "card";
    const media = document.createElement(type);
    media.src = url;
    if (type === "audio") media.controls = true;
    else media.alt = "Generated image";
    card.append(media);
    output.prepend(card);
}

// Use JATOS' base path so the example also works under a server URL prefix.
async function callProxy(path, body) {
    const suffix = path.replace(/^\/+/, "");
    const base = jatos.urlBasePath.replace(/\/?$/, "/");
    const url = base + "publix/api/v1/studyResults/" +
        encodeURIComponent(jatos.studyResultUuid) + "/" + provider + (suffix ? "/" + suffix : "");
    const response = await fetch(url, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(body)
    });
    const contentType = response.headers.get("content-type") || "";
    if (!response.ok) {
        const details = await response.text();
        throw new Error("HTTP " + response.status + (details ? "\n" + details : ""));
    }
    if (contentType.includes("json")) return response.json();
    if (contentType.startsWith("audio/") || contentType.startsWith("image/")) return response.blob();
    return response.text();
}

async function generateText() {
    const model = value("model");
    const prompt = value("prompt");
    if (!model || !prompt) throw new Error("Enter a model and a prompt.");
    let body;
    let path = value("textPath");
    switch (provider) {
        case "anthropic": {
            const maxTokens = Number(value("maxTokens"));
            if (!Number.isInteger(maxTokens) || maxTokens < 1)
                throw new Error("Maximum output tokens must be a positive integer.");
            body = {model, max_tokens: maxTokens, messages: [{role: "user", content: prompt}]};
            break;
        }
        case "ollama":
            body = {model, messages: [{role: "user", content: prompt}], stream: false};
            break;
        case "mistral":
            body = {model, messages: [{role: "user", content: prompt}]};
            break;
        case "gemini":
            // Gemini puts the model in the endpoint, not in the request body.
            if (!/^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(model))
                throw new Error("Enter a model ID without a path, for example gemini-3.8-flash.");
            path = path.replaceAll("{model}", model);
            body = {contents: [{role: "user", parts: [{text: prompt}]}]};
            break;
        default:
            body = {model, input: prompt};
    }
    const result = await callProxy(path, body);
    showText("Full response", result);
    let text;
    switch (provider) {
        case "anthropic":
            text = result?.content?.filter(item => item.type === "text").map(item => item.text).join("\n");
            break;
        case "ollama":
            text = result?.message?.content;
            break;
        case "mistral": {
            const content = result?.choices?.[0]?.message?.content;
            text = typeof content === "string" ? content
                : content?.filter(item => item.type === "text").map(item => item.text).join("\n");
            break;
        }
        case "gemini":
            text = result?.candidates?.[0]?.content?.parts
                ?.filter(part => typeof part.text === "string" && !part.thought).map(part => part.text).join("\n");
            break;
        default:
            text = result?.output?.flatMap(item => item.content || [])
                .filter(item => item.type === "output_text").map(item => item.text).join("\n");
    }
    if (text) showText("Generated text", text);
}

async function generateSpeech() {
    const blob = await callProxy(value("speechPath"), {
        model: value("speechModel"), input: value("prompt"), voice: "alloy"
    });
    if (!(blob instanceof Blob)) throw new Error("Expected an audio response.");
    showMedia(blob, "audio");
}

async function generateImage() {
    const result = await callProxy(value("imagePath"), {
        model: value("imageModel"), prompt: value("prompt"), n: 1, size: "1024x1024"
    });
    const encoded = result?.data?.[0]?.b64_json;
    if (!encoded) {
        showText("Full response", result);
        throw new Error("No base64 image returned. Use a GPT image model.");
    }
    const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
    showMedia(new Blob([bytes], {type: "image/png"}), "img");
}

jatos.onLoad(() => {
    status.textContent = "Ready. Choose a generation to test the proxy.";
    buttons.forEach(button => button.disabled = false);
});

buttons.forEach(button => button.addEventListener("click", async () => {
    buttons.forEach(item => item.disabled = true);
    status.textContent = "Working…";
    try {
        switch (button.dataset.action) {
            case "text": await generateText(); break;
            case "speech": await generateSpeech(); break;
            case "image": await generateImage(); break;
            case "clear": clearOutput(); break;
            case "end": await jatos.endStudy(); return;
        }
        status.textContent = "Ready.";
    } catch (error) {
        showText("Request failed", error.message || String(error));
        status.textContent = "Request failed. Check the response below.";
    } finally {
        buttons.forEach(item => item.disabled = false);
    }
}));
window.addEventListener("pagehide", clearOutput);
