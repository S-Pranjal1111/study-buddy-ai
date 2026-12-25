// StudyBuddy AI: turns study notes into flashcards using Google Gemini.
//
// The whole idea in 4 steps:
//   1. Read the notes the user pasted (or the PDF they attached, see pdf.js).
//   2. Build a PROMPT: instructions for the AI, with the notes inside.
//   3. Send the prompt to Gemini's API (a web address that runs the AI) with the user's API key.
//   4. Gemini answers with JSON (structured data), which we turn into flashcards on the page.

// Which Gemini model to use. "flash" models are fast and free-tier friendly;
// "latest" means Google always points it at their newest flash model.
const MODEL = "gemini-flash-latest";
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
const KEY_STORAGE = "study-buddy-ai:key";

// Shortcut: $("notes") finds the element with id="notes" on the page.
const $ = (id) => document.getElementById(id);

// ------------------------------------------------------------------
// Step 2: the prompt. This is just text, but it is the most important
// part: it tells the AI exactly what we want and in what shape.
// ------------------------------------------------------------------
function buildPrompt(notes, count, hasPdf) {
  const source = hasPdf ? (notes ? "the attached PDF and the notes below" : "the attached PDF") : "the notes below";
  return `You are a helpful study assistant.
Make exactly ${count} flashcards from ${source}.

Rules:
- Each card tests ONE important fact or idea from the notes.
- The question is short and clear. The answer is 1-2 sentences.
- For each card also write 3 wrong answers for a quiz. They must be clearly wrong
  according to the notes, but believable, and similar in length and style to the
  right answer so the length doesn't give it away.
- Questions and right answers only use information that is in the notes.
- Write in the same language as the notes.
- Also give the notes a short title (max 6 words).
${notes ? `\nNotes:\n"""\n${notes}\n"""` : ""}`;
}

// The SCHEMA tells Gemini the exact JSON shape to answer with,
// so our code never has to guess what the answer looks like:
// { "title": "...", "cards": [ { "question": "...", "answer": "...", "wrongAnswers": ["...", "...", "..."] }, ... ] }
const SCHEMA = {
  type: "OBJECT",
  properties: {
    title: { type: "STRING" },
    cards: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          question: { type: "STRING" },
          answer: { type: "STRING" },
          wrongAnswers: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["question", "answer", "wrongAnswers"],
      },
    },
  },
  required: ["title", "cards"],
};

// ------------------------------------------------------------------
// Step 3: call the API. fetch() sends a request over the internet and
// waits for the answer. "async/await" means "wait here until it's back".
// ------------------------------------------------------------------
async function askGemini(apiKey, prompt, pdf) {
  // A message to Gemini is a list of "parts". The PDF, if there is one, is its own part.
  const messageParts = [{ text: prompt }];
  if (pdf) messageParts.unshift({ inlineData: { mimeType: "application/pdf", data: pdf.data } });

  const response = await fetch(API_URL, {
    method: "POST", // POST = "here is some data, please process it"
    headers: {
      "Content-Type": "application/json", // we're sending JSON
      "x-goog-api-key": apiKey,           // proves who is asking (and who pays)
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: messageParts }],
      generationConfig: {
        responseMimeType: "application/json", // "answer in JSON, not normal text"
        responseSchema: SCHEMA,               // "...and in exactly this shape"
        temperature: 0.4,                     // low = focused answers, high = creative ones
      },
    }),
  });

  const data = await response.json();

  // If something went wrong (wrong key, too many requests…), Google explains why.
  if (!response.ok) {
    throw new Error(data.error?.message || `Gemini returned error ${response.status}`);
  }

  // Gemini's answer is nested inside "candidates". Some models also send
  // "thought" parts (their thinking) before the answer, so we skip those.
  const parts = data.candidates?.[0]?.content?.parts || [];
  const text = parts.filter((p) => !p.thought).map((p) => p.text || "").join("");
  if (!text) throw new Error("Gemini sent an empty answer. Please try again.");

  // The answer is JSON text; JSON.parse turns it into a real JavaScript object.
  return JSON.parse(text);
}

// ------------------------------------------------------------------
// Step 4: show the flashcards on the page.
// ------------------------------------------------------------------
let currentDeck = { title: "", cards: [] }; // the deck on screen; quiz.js reads it too

function showDeck(title, cards) {
  currentDeck = { title: title || "Your flashcards", cards };
  closeQuiz(); // a quiz about the old deck makes no sense any more (see quiz.js)
  $("deck-title").textContent = currentDeck.title;
  // textContent (not innerHTML) so text from the AI can never run as code on the page.
  const elements = cards.map((card, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "flashcard";
    button.setAttribute("aria-label", `Card ${i + 1}: ${card.question} (click to flip)`);
    button.innerHTML = `
      <div class="inner">
        <div class="side front"><div class="tag">Question ${i + 1}</div><div class="text"></div></div>
        <div class="side back"><div class="tag">Answer</div><div class="text"></div></div>
      </div>`;
    button.querySelector(".front .text").textContent = card.question;
    button.querySelector(".back .text").textContent = card.answer;
    button.addEventListener("click", () => button.classList.toggle("flipped"));
    return button;
  });
  $("deck").replaceChildren(...elements);
  $("deck-section").hidden = false;
  $("deck-section").scrollIntoView({ behavior: "smooth", block: "start" });
}

function setStatus(message, isError = false) {
  $("status").textContent = message;
  $("status").classList.toggle("error", isError);
}

// ------------------------------------------------------------------
// Step 1 + wiring: what happens when you click "Make flashcards".
// ------------------------------------------------------------------
$("make").addEventListener("click", async () => {
  const apiKey = $("api-key").value.trim();
  const notes = $("notes").value.trim();
  const count = Number($("count").value);

  if (!apiKey) return setStatus("Paste your Gemini API key first (step 1).", true);
  const pdf = attachedPdf; // set in pdf.js when a PDF is attached
  if (!pdf && notes.length < 50) return setStatus("Paste a few sentences of notes, or upload a PDF.", true);

  $("make").disabled = true;
  setStatus(`Reading your notes and making flashcards… (${pdf ? "a PDF can take up to a minute" : "usually 5–15 seconds"})`);
  try {
    const result = await askGemini(apiKey, buildPrompt(notes.slice(0, 30000), count, Boolean(pdf)), pdf);
    if (!result.cards?.length) throw new Error("No flashcards came back. Try again with more notes.");
    showDeck(result.title, result.cards);
    setStatus(`Made ${result.cards.length} flashcards. Click a card to see the answer.`);
  } catch (error) {
    setStatus(error.message, true);
  } finally {
    $("make").disabled = false;
  }
});

// Returns a mixed-up copy of a list (Fisher–Yates shuffle).
function shuffled(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

$("shuffle").addEventListener("click", () => {
  const cards = shuffled($("deck").children);
  cards.forEach((c) => c.classList.remove("flipped"));
  $("deck").replaceChildren(...cards);
});

// Remember the key in this browser only if the user ticks the box.
// localStorage = a small storage space each website gets inside your browser.
$("remember").addEventListener("change", saveKey);
$("api-key").addEventListener("input", saveKey);
function saveKey() {
  const key = $("api-key").value.trim();
  if ($("remember").checked && key) localStorage.setItem(KEY_STORAGE, key);
  else localStorage.removeItem(KEY_STORAGE);
}
if (localStorage.getItem(KEY_STORAGE)) {
  $("api-key").value = localStorage.getItem(KEY_STORAGE);
  $("remember").checked = true;
}

// Demo: ready-made cards so visitors without a key can see how it works.
const DEMO_NOTES = `Photosynthesis is the process plants use to turn light energy into chemical energy. It happens in the chloroplasts, which contain a green pigment called chlorophyll. Plants take in carbon dioxide through small holes in their leaves called stomata, and water through their roots. Using sunlight, they turn these into glucose (a sugar) and release oxygen as a by-product. The overall equation is: 6CO2 + 6H2O + light → C6H12O6 + 6O2.`;
const DEMO_CARDS = [
  { question: "What is photosynthesis?", answer: "The process plants use to turn light energy into chemical energy (glucose).",
    wrongAnswers: ["The process plants use to turn oxygen into water.", "The process plants use to absorb minerals from the soil.", "The process plants use to turn glucose back into light energy."] },
  { question: "Where does photosynthesis happen?", answer: "In the chloroplasts of plant cells.",
    wrongAnswers: ["In the stomata of the leaves.", "In the roots of the plant.", "In the nucleus of plant cells."] },
  { question: "What is chlorophyll?", answer: "The green pigment in chloroplasts that absorbs light.",
    wrongAnswers: ["The sugar that plants make from sunlight.", "The gas that plants release into the air.", "The small holes that let air into the leaf."] },
  { question: "How do plants take in carbon dioxide?", answer: "Through small holes in their leaves called stomata.",
    wrongAnswers: ["Through their roots, along with water.", "Through the chlorophyll in their stems.", "Through their flowers during the day."] },
  { question: "What gas do plants release during photosynthesis?", answer: "Oxygen, as a by-product.",
    wrongAnswers: ["Carbon dioxide, as a by-product.", "Nitrogen, as a by-product.", "Hydrogen, as a by-product."] },
];
$("demo").addEventListener("click", () => {
  $("notes").value = DEMO_NOTES;
  removePdf();
  showDeck("Photosynthesis basics (demo)", DEMO_CARDS);
  setStatus("This is a demo with ready-made cards. Add your key to make cards from your own notes.");
});

renderDecks(); // show decks saved on earlier visits (see decks.js)
