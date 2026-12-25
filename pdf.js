// PDF upload: lets you attach a PDF, which is sent to Gemini along with the prompt.
// Gemini reads the pages itself (scanned pages too), so we don't extract the text here.

const MAX_PDF_MB = 10; // keeps the request comfortably small enough to send in one go
let attachedPdf = null; // { name, data } where data is the file as base64 text

// An API request is text, but a PDF is binary. Base64 is a way to write binary as text.
function readAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    // The result looks like "data:application/pdf;base64,JVBERi0…"; we only want the last part.
    reader.onload = () => resolve(reader.result.split(",")[1] || "");
    reader.onerror = () => reject(new Error("Couldn't read that file. Please try again."));
    reader.readAsDataURL(file);
  });
}

async function attachPdf(file) {
  if (file.size > MAX_PDF_MB * 1024 * 1024) {
    return setStatus(`That PDF is too big. The limit is ${MAX_PDF_MB} MB.`, true);
  }
  try {
    // Every real PDF has "%PDF-" near the start, whatever the file is called.
    const start = await file.slice(0, 1024).text();
    if (!start.includes("%PDF-")) return setStatus("That file isn't a PDF.", true);
    attachedPdf = { name: file.name, data: await readAsBase64(file) };
  } catch {
    return setStatus("Couldn't read that file. Please try again.", true);
  }
  $("pdf-name").textContent = `Attached: ${file.name}`;
  $("pdf-attached").hidden = false;
  setStatus("PDF attached. Now press Make flashcards.");
}

function removePdf() {
  attachedPdf = null;
  $("pdf-attached").hidden = true;
}

document.getElementById("choose-pdf").addEventListener("click", () => $("pdf-file").click());
document.getElementById("pdf-file").addEventListener("change", (event) => {
  const file = event.target.files[0];
  event.target.value = ""; // so choosing the same file again still counts as a change
  if (file) attachPdf(file);
});
document.getElementById("remove-pdf").addEventListener("click", () => {
  removePdf();
  setStatus("PDF removed.");
  $("choose-pdf").focus();
});

// Dropping a PDF on the notes card works too.
const dropZone = document.getElementById("notes-card");
const hasFiles = (event) => event.dataTransfer?.types.includes("Files");
dropZone.addEventListener("dragover", (event) => {
  if (!hasFiles(event)) return; // leave dragged text alone
  event.preventDefault(); // without this, the browser would open the PDF instead
  dropZone.classList.add("dropping");
});
dropZone.addEventListener("dragleave", (event) => {
  if (!dropZone.contains(event.relatedTarget)) dropZone.classList.remove("dropping");
});
dropZone.addEventListener("drop", (event) => {
  if (!hasFiles(event)) return;
  event.preventDefault();
  dropZone.classList.remove("dropping");
  if (event.dataTransfer.files[0]) attachPdf(event.dataTransfer.files[0]);
});
