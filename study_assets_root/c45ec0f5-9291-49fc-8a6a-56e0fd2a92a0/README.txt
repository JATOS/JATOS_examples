AI Proxy Example
================
Import ai_proxy_example.jzip into JATOS. This updates the earlier example and preserves its study and existing component UUIDs.
Component 1: OpenAI text (Responses API), speech, and image generation.
Component 2: Anthropic text (Messages API).
Component 3: Mistral text (Chat Completions API).
Component 4: Gemini text (generateContent API).
Component 5: Ollama local text (native Chat API).

In the study toolbar, choose More > AI providers. Configure each provider,
enable it and supply its API key (except Ollama, which needs no key). Alternatively inherit a user/global configuration.
Use /v1/ as the API base path for OpenAI, Anthropic, Mistral and Gemini to run all examples as supplied.
Keep the trailing slash for OpenAI. Choose a call limit and timeout appropriate for
your tests (image generation can need a longer timeout). Anthropic also needs a
valid API version in its server configuration.

If the configured base path is /v1/responses or /v1/messages, clear the text
endpoint suffix in the corresponding component. OpenAI speech and image examples
require a base path that allows their endpoints, normally /v1/.

For Ollama, install Ollama and download a model on a machine reachable from JATOS:
    ollama pull gemma3:1b
An administrator must set jatos.ai.ollama.proxy.serverUrl in jatos.conf, for example
http://localhost:11434 when Ollama runs on the same machine as JATOS, then restart JATOS.
Enable Ollama globally or in AI providers. Use /api/ as its API base path and chat as
the component's endpoint suffix. If the base path is /api/chat, leave the suffix empty.
The model field defaults to gemma3:1b and can be changed to another installed model.
No API key is needed. In Docker, localhost means the JATOS container, not the host.

Run the study. Requests happen only when a generation button is clicked.
Start the desired provider directly from the component list in JATOS.
There are no buttons to jump between providers. Finish Study ends the current run. Models and prompts are editable.
Mistral uses chat/completions. Gemini uses models/{model}:generateContent;
{model} is replaced with the Text model field, so enter only its model ID. Model access depends on
your provider account. The selected image model must return base64 image data.

Requests send JSON only. API keys stay in JATOS; never put keys in these assets.
HTTP errors are shown in full to help diagnose disabled providers, quota limits,
model access, or invalid configuration. Each generation consumes one proxy call.
The example does not save generated responses as study result data.
Responses are buffered, with no incremental token streaming.

API references:
https://developers.openai.com/api/reference/resources/responses/methods/create
https://developers.openai.com/api/reference/resources/images/methods/generate
https://platform.claude.com/docs/en/api/http/messages
https://docs.mistral.ai/api/endpoint/chat
https://ai.google.dev/api/generate-content
https://docs.ollama.com/api/chat
