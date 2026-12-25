// Saved decks: keeps decks in this browser (localStorage) so you can study them later.
// Nothing is uploaded. Clearing the browser's site data also clears saved decks.

const DECKS_STORAGE = "study-buddy-ai:decks";

function loadDecks() {
  try {
    const decks = JSON.parse(localStorage.getItem(DECKS_STORAGE));
    return Array.isArray(decks) ? decks.filter((d) => d && Array.isArray(d.cards)) : [];
  } catch {
    return []; // damaged data should never stop the page from working
  }
}

// Returns false if the browser refuses, for example because storage is full.
function storeDecks(decks) {
  try {
    localStorage.setItem(DECKS_STORAGE, JSON.stringify(decks));
    return true;
  } catch {
    return false;
  }
}

function renderDecks() {
  const decks = loadDecks();
  $("saved-section").hidden = decks.length === 0;
  $("saved-list").replaceChildren(
    ...decks.map((deck) => {
      const row = make("li", "saved-deck");
      const name = make("span", "", `${deck.title} (${deck.cards.length} card${deck.cards.length === 1 ? "" : "s"})`);

      const open = make("button", "btn ghost", "Open");
      open.type = "button";
      open.setAttribute("aria-label", `Open ${deck.title}`);
      open.addEventListener("click", () => {
        showDeck(deck.title, deck.cards);
        setStatus(`Opened "${deck.title}".`);
      });

      const remove = make("button", "btn ghost", "Delete");
      remove.type = "button";
      remove.setAttribute("aria-label", `Delete ${deck.title}`);
      remove.addEventListener("click", () => {
        if (!confirm(`Delete "${deck.title}"? This can't be undone.`)) return;
        storeDecks(loadDecks().filter((d) => d.id !== deck.id));
        renderDecks();
      });

      const buttons = make("div", "actions");
      buttons.append(open, remove);
      row.append(name, buttons);
      return row;
    })
  );
}

document.getElementById("save-deck").addEventListener("click", () => {
  const { title, cards } = currentDeck;
  const decks = loadDecks();
  // Saving the same cards twice would only make a duplicate.
  if (decks.some((d) => JSON.stringify(d.cards) === JSON.stringify(cards))) {
    return setStatus("This deck is already saved.");
  }
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  if (!storeDecks([{ id, title, cards }, ...decks])) {
    return setStatus("Couldn't save: this browser's storage is full or turned off.", true);
  }
  renderDecks();
  setStatus(`Saved "${title}" in this browser.`);
});
