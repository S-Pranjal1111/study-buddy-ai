// Quiz mode: turns the current flashcards into multiple-choice questions.
// No AI call happens here. Gemini already wrote the wrong answers with the cards,
// and plain code checks what you picked, so the score never depends on the AI.

// Cards we can quiz on need at least one wrong answer that differs from the right one.
function toQuizQuestions(cards) {
  return cards
    .map((card) => {
      const wrong = [...new Set(card.wrongAnswers || [])].filter((w) => w && w !== card.answer);
      return { card, options: shuffled([card.answer, ...wrong.slice(0, 3)]) };
    })
    .filter((q) => q.options.length > 1);
}

// Small helper: make an element with a class and (safe) text.
function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function closeQuiz() {
  $("quiz").hidden = true;
  $("quiz").replaceChildren();
  $("deck").hidden = false;
  $("shuffle").hidden = false;
  $("start-quiz").textContent = "Start quiz";
}

function startQuiz(cards) {
  const questions = shuffled(toQuizQuestions(cards));
  if (!questions.length) return setStatus("These cards have no quiz answers. Make a new deck to get a quiz.", true);
  $("deck").hidden = true; // hide the cards: their backs show the answers
  $("shuffle").hidden = true;
  $("quiz").hidden = false;
  $("start-quiz").textContent = "Back to cards";
  showQuestion(questions, 0, []);
}

// Shows question number `index`. `missed` collects the cards answered wrongly.
function showQuestion(questions, index, missed) {
  const { card, options } = questions[index];
  const heading = make("p", "quiz-question", card.question);
  heading.tabIndex = -1; // lets us move keyboard and screen-reader focus here
  const list = make("div", "options");
  const feedback = make("p", "status");
  feedback.setAttribute("role", "status");
  const next = make("button", "btn primary", index + 1 < questions.length ? "Next question" : "See score");
  next.type = "button";
  next.hidden = true;

  for (const option of options) {
    const button = make("button", "option", option);
    button.type = "button";
    button.addEventListener("click", () => {
      const correct = option === card.answer;
      if (!correct) missed.push(card);
      for (const b of list.children) {
        b.disabled = true;
        if (b.textContent === card.answer) b.classList.add("right");
      }
      if (!correct) button.classList.add("wrong");
      feedback.textContent = correct ? "Correct!" : `Not quite. The answer is: ${card.answer}`;
      next.hidden = false;
      next.focus();
    });
    list.append(button);
  }
  next.addEventListener("click", () => {
    if (index + 1 < questions.length) showQuestion(questions, index + 1, missed);
    else showScore(questions.length, missed);
  });

  $("quiz").replaceChildren(make("p", "hint", `Question ${index + 1} of ${questions.length}`), heading, list, feedback, next);
  heading.focus();
}

function showScore(total, missed) {
  const right = total - missed.length;
  const heading = make("p", "quiz-question", `You got ${right} out of ${total} (${Math.round((right / total) * 100)}%)`);
  heading.tabIndex = -1;
  const buttons = make("div", "actions");
  const parts = [heading];

  if (missed.length) {
    const list = make("ul", "missed");
    for (const card of missed) list.append(make("li", "", `${card.question} ${card.answer}`));
    parts.push(make("p", "hint", "Worth another look:"), list);
    const retry = make("button", "btn primary", "Retry missed questions");
    retry.type = "button";
    retry.addEventListener("click", () => startQuiz(missed));
    buttons.append(retry);
  }
  const again = make("button", "btn ghost", "Restart full quiz");
  again.type = "button";
  again.addEventListener("click", () => startQuiz(currentDeck.cards));
  buttons.append(again);

  $("quiz").replaceChildren(...parts, buttons);
  heading.focus();
}

document.getElementById("start-quiz").addEventListener("click", () => {
  if ($("quiz").hidden) startQuiz(currentDeck.cards);
  else closeQuiz();
});
