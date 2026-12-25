# StudyBuddy AI

**Paste your study notes or upload a PDF. AI turns them into flashcards and a multiple-choice quiz.**

[Try it live](https://s-pranjal1111.github.io/study-buddy-ai/) (click *See a demo* if you don't have a key yet)

## How it works

1. You paste your notes or attach a PDF (up to 10 MB), and choose how many cards you want.
2. The app writes a **prompt**: instructions for the AI with your notes inside. A PDF is sent next to the prompt, and Gemini reads its pages.
3. It sends the prompt to **Google Gemini's API** with your API key.
4. Gemini answers in **JSON** with an exact shape (a title and a list of questions, answers and wrong answers), set by a **response schema**.
5. The app turns that JSON into flashcards. Click one to flip it, or press *Start quiz* to test yourself, see your score and retry the ones you missed.

There's no server: everything runs in your browser, and your key goes only to Google.

## Run it locally

No install needed. In this folder, run:

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page layout |
| `style.css` | Styles, including the flip animation |
| `quiz.js` | Quiz mode: options, score and retrying missed questions |
| `decks.js` | Saving, opening and deleting decks in the browser |
| `pdf.js` | Attaching a PDF and checking it before it is sent |
| `app.js` | The prompt, the Gemini API call and the flashcards (with comments explaining each step) |

## Roadmap

- [x] Notes to flashcards
- [x] Quiz mode with a score
- [x] Upload a PDF instead of pasting text
- [x] Save decks to study later (kept in your browser)

## Built with

HTML, CSS, JavaScript, Google Gemini API, GitHub Pages
