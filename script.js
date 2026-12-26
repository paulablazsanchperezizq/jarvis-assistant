

const activateButton = document.getElementById("activateButton");
const sendButton = document.getElementById("sendButton");
const userInput = document.getElementById("userInput");
const chatMessages = document.getElementById("chatMessages");
const voiceToggle = document.getElementById("voiceToggle");

const core = document.getElementById("core");
const coreStatus = document.getElementById("coreStatus");
const systemState = document.getElementById("systemState");
const message = document.getElementById("message");
const clock = document.getElementById("clock");

let active = false;
let voiceEnabled = true;
let engine = null;
let modelLoading = false;

const MODEL_ID = "Llama-3.2-1B-Instruct-q4f32_1-MLC";

const conversationHistory = [];

const memory = {
  name: null,
  facts: []
};

// RELOJ
function updateClock() {
  clock.textContent = new Date().toLocaleTimeString("es-ES");
}

updateClock();
setInterval(updateClock, 1000);

// VOZ J.A.R.V.I.S.
function speak(text) {
  if (!voiceEnabled || !("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();

  const voices = window.speechSynthesis.getVoices();

  const selectedVoice = voices.find(v =>
    v.name.toLowerCase().includes("es-es-x-eef-local")
  );

  const speech = new SpeechSynthesisUtterance(text);

  speech.lang = "es-ES";
  speech.rate = 0.90;
  speech.pitch = 0.85;
  speech.volume = 1;

  if (selectedVoice) {
    speech.voice = selectedVoice;
  }

  window.speechSynthesis.speak(speech);
}

// MOSTRAR MENSAJES
function addMessage(sender, text, type) {
  const container = document.createElement("div");
  container.className = type;

  const name = document.createElement("strong");
  name.textContent = sender;

  const paragraph = document.createElement("p");
  paragraph.textContent = text;

  container.appendChild(name);
  container.appendChild(paragraph);

  chatMessages.appendChild(container);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// MEMORIA DE SESIÓN
function learnFromMessage(text) {
  const nameMatch = text.match(
    /(?:me llamo|mi nombre es|puedes llamarme)\s+([a-záéíóúñ]+)/i
  );

  if (nameMatch) {
    memory.name = nameMatch[1];
  }

  const factMatch = text.match(
    /(?:recuerda que|quiero que recuerdes que|ten en cuenta que)\s+(.+)/i
  );

  if (factMatch) {
    const fact = factMatch[1].trim();

    if (fact && !memory.facts.includes(fact)) {
      memory.facts.push(fact);
    }
  }
}

function getMemorySummary() {
  const details = [];

  if (memory.name) {
    details.push("El nombre del usuario es " + memory.name + ".");
  }

  if (memory.facts.length > 0) {
    details.push(
      "Datos que el usuario ha pedido recordar: " +
      memory.facts.join("; ") + "."
    );
  }

  return details.length
    ? details.join(" ")
    : "No hay datos personales guardados.";
}

// INSTRUCCIONES DEL ASISTENTE
function getSystemPrompt() {
  return `
Eres J.A.R.V.I.S., un asistente personal de inteligencia artificial.

Tu personalidad:
- Eres educado, inteligente, tranquilo y eficiente.
- Hablas en español, salvo que el usuario pida otro idioma.
- Tienes un estilo tecnológico, elegante y ligeramente británico.
- Puedes dirigirte al usuario como señor o señora cuando resulte natural.
- Respondes de manera clara y natural.

Tus reglas:
- Responde a lo que realmente te preguntan.
- Puedes mantener el contexto de la conversación.
- No inventes que has realizado acciones que no puedes realizar.
- No afirmes que tienes acceso al ordenador, archivos, internet o aplicaciones si no lo tienes.
- Si no sabes algo, dilo con sinceridad.
- No repitas constantemente tu presentación.

Memoria de esta sesión:
${getMemorySummary()}
`;
}

// CARGAR EL MODELO DE IA
async function loadAI() {
  if (engine) return true;
  if (modelLoading) return false;

  modelLoading = true;
  coreStatus.textContent = "LOADING AI";
  message.textContent = "Connecting to J.A.R.V.I.S. neural network...";

  try {
    const webllm = await import(
      "https://esm.run/@mlc-ai/web-llm"
    );

    message.textContent = "Downloading and preparing AI model...";

   const appConfig = {
  ...webllm.prebuiltAppConfig,
  cacheBackend: "indexeddb"
};

engine = await webllm.CreateMLCEngine(MODEL_ID, {
  appConfig,
  initProgressCallback: (progress) => {
    if (progress.text) {
      message.textContent = progress.text;
    }
  }
});

    coreStatus.textContent = "AI ONLINE";
    message.textContent = "J.A.R.V.I.S. artificial intelligence is ready.";

    addMessage(
      "J.A.R.V.I.S.",
      "Sistemas conectados. Mi inteligencia artificial está preparada para recibir instrucciones.",
      "jarvis-message"
    );

    speak("Inteligencia artificial conectada. A su disposición.");

    return true;

  } catch (error) {
    console.error("JARVIS AI ERROR:", error);

    coreStatus.textContent = "AI ERROR";
    message.textContent =
      "No se ha podido cargar la inteligencia artificial. " +
      error.message;

    addMessage(
      "J.A.R.V.I.S.",
      "No he podido iniciar mi modelo de inteligencia artificial. Compruebe la conexión y consulte la consola para más detalles.",
      "jarvis-message"
    );

    return false;

  } finally {
    modelLoading = false;
  }
}

// ACTIVAR Y APAGAR SISTEMA
activateButton.addEventListener("click", async () => {
  if (active) {
    active = false;

    coreStatus.textContent = "STANDBY MODE";
    systemState.textContent = "STANDBY";
    message.textContent = "Awaiting user authorization...";
    activateButton.textContent = "INITIALIZE SYSTEM";

    window.speechSynthesis?.cancel();
    return;
  }

  active = true;

  coreStatus.textContent = "INITIALIZING";
  systemState.textContent = "ONLINE";
  message.textContent = "Initializing J.A.R.V.I.S...";
  activateButton.textContent = "SHUT DOWN SYSTEM";

  await loadAI();
});

// GENERAR RESPUESTA CON INTELIGENCIA ARTIFICIAL
async function generateAIResponse(text) {
  const messages = [
    {
      role: "system",
      content: getSystemPrompt()
    },
    ...conversationHistory.slice(-12)
  ];

  const result = await engine.chat.completions.create({
    messages: messages,
    temperature: 0.7,
    max_tokens: 300
  });

  return result.choices[0].message.content.trim();
}

// ENVIAR MENSAJES
async function sendMessage() {
  const text = userInput.value.trim();

  if (!text) return;

  if (!active) {
    message.textContent = "Please initialize J.A.R.V.I.S. first.";
    return;
  }

  if (!engine) {
    message.textContent = modelLoading
      ? "The AI model is still loading..."
      : "AI is not available. Please initialize the system again.";
    return;
  }

  addMessage("YOU", text, "user-message");

  userInput.value = "";
  sendButton.disabled = true;

  // COMANDO DE MEMORIA
  if (text.toLowerCase().includes("olvida todo")) {
    memory.name = null;
    memory.facts = [];
    conversationHistory.length = 0;

    const response = "He borrado la memoria de esta sesión, señor.";

    addMessage("J.A.R.V.I.S.", response, "jarvis-message");
    speak(response);

    sendButton.disabled = false;
    return;
  }

  learnFromMessage(text);

  conversationHistory.push({
    role: "user",
    content: text
  });

  coreStatus.textContent = "THINKING";
  message.textContent = "J.A.R.V.I.S. is processing your request...";

  try {
    const response = await generateAIResponse(text);

    conversationHistory.push({
      role: "assistant",
      content: response
    });

    addMessage("J.A.R.V.I.S.", response, "jarvis-message");

    coreStatus.textContent = "AI ONLINE";
    message.textContent = "Communication established.";

    speak(response);

  } catch (error) {
    console.error("RESPONSE ERROR:", error);

    const errorMessage =
      "He encontrado un problema al generar la respuesta. Puede intentarlo de nuevo, señor.";

    addMessage("J.A.R.V.I.S.", errorMessage, "jarvis-message");

    coreStatus.textContent = "AI ERROR";
    message.textContent = error.message;

  } finally {
    sendButton.disabled = false;
    userInput.focus();
  }
}

sendButton.addEventListener("click", sendMessage);

userInput.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    sendMessage();
  }
});

// VOZ ON / OFF
voiceToggle.addEventListener("click", () => {
  voiceEnabled = !voiceEnabled;

  if (!voiceEnabled) {
    window.speechSynthesis.cancel();
    voiceToggle.textContent = "🔇 VOICE: OFF";
  } else {
    voiceToggle.textContent = "🔊 VOICE: ON";
    speak("Sistema de voz activado, señor.");
  }
});
