// the word list starts empty: every learner adds their own words with "Add Vocabulary"
let words = [];

const MAX_TRY = 3;
const NUM_BOXES = 8;
const SAVE_KEY = "wocable-progress";
const WORDS_KEY = "wocable-words";
const OLD_VOCAB_KEY = "wocable-vocab";
const BOX0_MIGRATION_KEY = "wocable-box0-migrated";
const TOPIC_MIN = 5;                       // a topic needs at least this many words
const TOPIC_MAX = 15;                      // and holds at most this many words
const DEFAULT_TOPIC = "Basic";   // subject for words that have none yet (and the suggestion for the very first words)
const BACKUP_VERSION = 2;                  // format number of the backup file (2 = words have ids, progress is by id)
const TOUR_KEY = "wocable-tour-done";      // set when the tour was seen or skipped
// ---- the tour works in a practice space ----
// While the tour runs, your real data is copied to TOUR_BACKUP_KEY and the app starts empty.
// When the tour ends (or the tab was closed during the tour) the real data is put back, so it is never lost.
const TOUR_BACKUP_KEY = "wocable-tour-backup";
const TOUR_RUN_KEY = "wocable-tour-run";   // sessionStorage: the tour is running in this tab (value = step)
function tourRunIndex() {
  try { const v = sessionStorage.getItem(TOUR_RUN_KEY); return v === null ? null : Number(v) || 0; } catch (err) { return null; }
}
function realKeys() {
  const keys = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith("wocable-") && k !== TOUR_KEY && k !== TOUR_BACKUP_KEY && k !== "wocable-no-stats") keys.push(k);   // the statistics opt-out is not part of the practice space
  }
  return keys;
}
// Puts the real data back. After a first visit (no words before) the languages chosen in the tour are kept.
function leaveSandbox() {
  const raw = localStorage.getItem(TOUR_BACKUP_KEY);
  if (raw === null) return;
  let snap;
  try { snap = JSON.parse(raw); } catch (err) { return; }   // broken backup: touch nothing
  const hadWords = snap["wocable-words"] && snap["wocable-words"] !== "[]";
  const chosen = localStorage.getItem("wocable-settings");
  Object.keys(snap).forEach((k) => { if (snap[k] !== null) localStorage.setItem(k, snap[k]); });
  realKeys().forEach((k) => { if (!(k in snap)) localStorage.removeItem(k); });
  if (!hadWords && chosen !== null) localStorage.setItem("wocable-settings", chosen);
  localStorage.removeItem(TOUR_BACKUP_KEY);
}
// closed tab during the tour: the next visit starts with the real data again
if (localStorage.getItem(TOUR_BACKUP_KEY) !== null && tourRunIndex() === null) leaveSandbox();
// true when nothing was ever saved in this browser: the guided tour starts by itself then
const isFirstVisit = localStorage.getItem(WORDS_KEY) === null &&
  localStorage.getItem(SAVE_KEY) === null && localStorage.getItem(OLD_VOCAB_KEY) === null;
const SETTINGS_KEY = "wocable-settings";   // language settings of the word list
const SCHEMA_KEY = "wocable-schema";       // "2" = words have ids and progress is saved by id
let count = 0;

let lastWord = null;   // id of the word asked last
let pick, secret;
let locked = false;
let progress = loadProgress();   // {wordId: {box, silver?, gold?}}

//---------- text, languages and settings ----------
// One word list has one language for the hints and one for the answers (set in the settings window).
// The language decides the writing direction (Arabic goes from right to left) and later the keyboard.

// code -> name and normal writing direction. "other" has no keyboard and goes left to right.
const LANGUAGES = {
  af: { name: "Afrikaans", dir: "ltr" },
  am: { name: "Amharic", dir: "ltr" },
  ar: { name: "Arabic", dir: "rtl" },
  hy: { name: "Armenian", dir: "ltr" },
  az: { name: "Azerbaijani", dir: "ltr" },
  eu: { name: "Basque", dir: "ltr" },
  be: { name: "Belarusian", dir: "ltr" },
  bn: { name: "Bengali", dir: "ltr" },
  bs: { name: "Bosnian", dir: "ltr" },
  bg: { name: "Bulgarian", dir: "ltr" },
  my: { name: "Burmese", dir: "ltr" },
  ca: { name: "Catalan", dir: "ltr" },
  zh: { name: "Chinese", dir: "ltr" },
  hr: { name: "Croatian", dir: "ltr" },
  cs: { name: "Czech", dir: "ltr" },
  da: { name: "Danish", dir: "ltr" },
  nl: { name: "Dutch", dir: "ltr" },
  en: { name: "English", dir: "ltr" },
  et: { name: "Estonian", dir: "ltr" },
  fi: { name: "Finnish", dir: "ltr" },
  fr: { name: "French", dir: "ltr" },
  gl: { name: "Galician", dir: "ltr" },
  ka: { name: "Georgian", dir: "ltr" },
  de: { name: "German", dir: "ltr" },
  el: { name: "Greek", dir: "ltr" },
  gu: { name: "Gujarati", dir: "ltr" },
  he: { name: "Hebrew", dir: "rtl" },
  hi: { name: "Hindi", dir: "ltr" },
  hu: { name: "Hungarian", dir: "ltr" },
  is: { name: "Icelandic", dir: "ltr" },
  id: { name: "Indonesian", dir: "ltr" },
  ga: { name: "Irish", dir: "ltr" },
  it: { name: "Italian", dir: "ltr" },
  ja: { name: "Japanese", dir: "ltr" },
  kn: { name: "Kannada", dir: "ltr" },
  kk: { name: "Kazakh", dir: "ltr" },
  km: { name: "Khmer", dir: "ltr" },
  ko: { name: "Korean", dir: "ltr" },
  ku: { name: "Kurdish (Kurmanji)", dir: "ltr" },   // Kurmanji is written in the Latin alphabet
  ky: { name: "Kyrgyz", dir: "ltr" },
  lo: { name: "Lao", dir: "ltr" },
  lv: { name: "Latvian", dir: "ltr" },
  lt: { name: "Lithuanian", dir: "ltr" },
  mk: { name: "Macedonian", dir: "ltr" },
  ms: { name: "Malay", dir: "ltr" },
  ml: { name: "Malayalam", dir: "ltr" },
  mt: { name: "Maltese", dir: "ltr" },
  mnk: { name: "Mandinka", dir: "ltr" },
  mr: { name: "Marathi", dir: "ltr" },
  mn: { name: "Mongolian", dir: "ltr" },
  ne: { name: "Nepali", dir: "ltr" },
  no: { name: "Norwegian", dir: "ltr" },
  ps: { name: "Pashto", dir: "rtl" },
  fa: { name: "Persian", dir: "rtl" },
  pl: { name: "Polish", dir: "ltr" },
  pt: { name: "Portuguese", dir: "ltr" },
  pa: { name: "Punjabi", dir: "ltr" },
  ro: { name: "Romanian", dir: "ltr" },
  ru: { name: "Russian", dir: "ltr" },
  sr: { name: "Serbian", dir: "ltr" },
  si: { name: "Sinhala", dir: "ltr" },
  sk: { name: "Slovak", dir: "ltr" },
  sl: { name: "Slovenian", dir: "ltr" },
  so: { name: "Somali", dir: "ltr" },
  es: { name: "Spanish", dir: "ltr" },
  sw: { name: "Swahili", dir: "ltr" },
  sv: { name: "Swedish", dir: "ltr" },
  tl: { name: "Tagalog", dir: "ltr" },
  tg: { name: "Tajik", dir: "ltr" },
  ta: { name: "Tamil", dir: "ltr" },
  te: { name: "Telugu", dir: "ltr" },
  th: { name: "Thai", dir: "ltr" },
  tr: { name: "Turkish", dir: "ltr" },
  tk: { name: "Turkmen", dir: "ltr" },
  uk: { name: "Ukrainian", dir: "ltr" },
  ur: { name: "Urdu", dir: "rtl" },
  uz: { name: "Uzbek", dir: "ltr" },
  vi: { name: "Vietnamese", dir: "ltr" },
  cy: { name: "Welsh", dir: "ltr" },
  yi: { name: "Yiddish", dir: "rtl" },
  zu: { name: "Zulu", dir: "ltr" },
  other: { name: "Other", dir: "ltr" }
};

// settings: language of the hints and of the answers, and the direction ("auto" = the usual one of the language)
// autoBackup: save a backup file first when an action replaces your words (for example Import)
const DEFAULT_SETTINGS = { hintLang: "de", targetLang: "en", hintDir: "auto", targetDir: "auto", autoBackup: true };
let settings = loadSettings();

// Keeps only valid values; everything else falls back to the default.
function sanitizeSettings(raw) {
  const out = Object.assign({}, DEFAULT_SETTINGS);
  if (raw && typeof raw === "object") {
    for (const side of ["hint", "target"]) {
      if (LANGUAGES[raw[side + "Lang"]]) out[side + "Lang"] = raw[side + "Lang"];
      if (["auto", "ltr", "rtl"].includes(raw[side + "Dir"])) out[side + "Dir"] = raw[side + "Dir"];
    }
    if (typeof raw.autoBackup === "boolean") out.autoBackup = raw.autoBackup;
  }
  return out;
}
function loadSettings() {
  try {
    return sanitizeSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY)));
  } catch (err) {
    return Object.assign({}, DEFAULT_SETTINGS);   // no settings saved yet: defaults
  }
}
function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

// side is "hint" or "target". Language code and writing direction of that side.
function langOf(side) { return settings[side + "Lang"]; }
function dirOf(side) {
  const d = settings[side + "Dir"];
  return d === "auto" ? LANGUAGES[langOf(side)].dir : d;
}

// Marks an element with the language and direction of the hints or the answers.
// Needed for right-to-left scripts, for screen readers and for the right font.
function tagText(el, side) {
  const code = langOf(side);
  if (code !== "other") el.lang = code;
  else el.removeAttribute("lang");
  el.dir = dirOf(side);
  return el;
}

// Reverse cards have hint and answer swapped, so their languages are swapped too.
// sideOf(word, "hint") tells which language the hint of THIS word is written in.
function sideOf(word, side) {
  if (!word.rev) return side;
  return side === "hint" ? "target" : "hint";
}

// Makes a stable id for a word. The progress is saved under this id, so words can be edited freely.
function newId() {
  return "w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// Text is saved in the "composed" Unicode form, so an accent typed as one character and
// an accent typed as two (letter + accent) are the same word. Important for Vietnamese and Arabic.
function norm(s) {
  return String(s).normalize("NFC");
}

// Splits text into the letters a person sees (one Vietnamese letter with tone = one letter,
// one Hindi conjunct = one letter). Plain split("") would cut such letters apart.
const segmenter = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
function letters(s) {
  const text = norm(s);
  return segmenter ? Array.from(segmenter.segment(text), (x) => x.segment) : Array.from(text);
}

// Key for comparing words without upper/lower case. Uses the rules of the language (Turkish I and i).
function fold(s, side = "target") {
  const code = langOf(side);
  try {
    return norm(s).toLocaleLowerCase(code === "other" ? undefined : code);
  } catch (err) {
    return norm(s).toLowerCase();
  }
}

//load progress from old session
function loadProgress(){
  try {
    const text = localStorage.getItem(SAVE_KEY);
    return text ? JSON.parse(text) : {};
  } catch (err) {
    console.error("Load old saving failed:", err);
    return {};
  }
}

//save progress
function saveProgress(){
  localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
}

//return the box of the word (a word object).
//Box 0 = new word that was never learned. Words without a saved entry are in box 0.
//Boxes 1-8 = words that are already practiced in the normal game.
function boxFrom(word){
  const entry = progress[word.id];
  return entry ? entry.box : 0;
}

//Calculates new box of word according to amount of guesses
function changeBox(word, numGuesses, win){
  const key = word.id;
  const oldBox = boxFrom(word);
  let newBox = oldBox;
  if (!win) {
    newBox -= 2;
  } else if (numGuesses === 1) {
    newBox += 2;
  } else if (numGuesses <= 3) {
    newBox++;
  }
  // a word never falls back into box 0; the lowest box after learning is box 1
  newBox = Math.max(1, Math.min(NUM_BOXES, newBox));
  // keep the other saved values of the word (silver / gold), only the box changes
  progress[key] = Object.assign({}, progress[key], { box: newBox });
  saveProgress();
  syncMedals();   // reaching box 8 or falling into box 1 can change the medal
  return { oldBox, newBox };
}

//weighting of the 8 boxes
const WEIGHTING = [20, 14, 10, 7, 5, 3, 2, 1];

function pickWord() {
  //only words in box 1-8 can be asked. Box 0 words are new and not learned yet
  const eligible = words.filter((w) => boxFrom(w) >= 1);

  //puts all eligible words in array but last word to prevent picking same word again
  let candidat = eligible.filter((w) => w.id !== lastWord);
  if (candidat.length === 0) candidat = eligible;

  //nothing to practice (e.g. all words are still in box 0)
  if (candidat.length === 0) return null;

  //sort words in candidat array according to their boxes
  const boxes = Array.from({ length: NUM_BOXES }, () => []);
  for (const w of candidat) {
    boxes[boxFrom(w) - 1].push(w);
  }

  //count sum of weight from all boxes with words
  let sum = 0;
  for (let i = 0; i < NUM_BOXES; i++){
    if (boxes[i].length > 0) sum += WEIGHTING[i];
  }

  //pick box according to weight
  let r = Math.random() * sum;
  for (let i = 0; i < NUM_BOXES; i++) {
    if (boxes[i].length === 0) continue;
    r -= WEIGHTING[i];
    if (r < 0) {
      const list = boxes[i];
      return list[Math.floor(Math.random() * list.length)];
    }
  }
}

//count words in boxes
function updateView(){
  syncMedals();   //medals and reverse cards first, so the counters below are complete
  //index = box number, so counts[0] is box 0 (new words)
  const counts = Array(NUM_BOXES + 1).fill(0);
  for (const w of words){
    counts[boxFrom(w)]++;
  }
  for (let i = 0; i <= NUM_BOXES; i++){
    document.querySelector(`#box-${i} b`).textContent = counts[i];
  }
  renderMap();         //progress may have unlocked a new path
  checkBox1Room();
  updateNewStatus();   //the "New words" button depends on how many words are in box 0 and box 1
}

//build box overview
function buildView(){
  const elem = document.querySelector("#boxView");
  elem.innerHTML = "";
  //starts at box 0 (new words) and ends at the last box
  for (let i = 0; i <= NUM_BOXES; i++){
    // every box is a button: a click shows the words inside (see openBox)
    const box = document.createElement("button");
    box.type = "button";
    box.className = "boxes";
    box.id = "box-" + i;
    box.append("Box " + i + ": ", document.createElement("b"));
    box.querySelector("b").textContent = "0";
    box.addEventListener("click", () => openBox(i));
    elem.appendChild(box);
  }
}

//preparation for a new game
let gameKeyboard = null;   // the on-screen keyboard of the game (see the keyboard section)

function newGame(){
  pick = pickWord();

  //no word in box 1-8: nothing to ask. Lock the game and tell the user
  if (!pick) {
    secret = null;
    locked = true;
    count = 0;
    document.querySelector("#hint").textContent = "No words to practice yet.";
    document.querySelector("#board").innerHTML = "";
    document.querySelector("#msg").textContent = words.length === 0
      ? 'Your list is empty. Click "Add Vocabulary" to add your first words.'
      : "New words are in box 0 and have to be learned first.";
    document.querySelector("#guess").value = "";
    return;
  }

  lastWord = pick.id;
  secret = pick.target;
  locked = false;
  count = 0;

  // "Translate: " and then the hint, which has its own language and direction
  const hintBox = document.querySelector("#hint");
  hintBox.textContent = "Translate: ";
  const hintWord = tagText(document.createElement("span"), sideOf(pick, "hint"));
  hintWord.textContent = pick.hint;
  hintBox.appendChild(hintWord);
  const hf = sizeFactor(pick.hint);
  hintBox.style.fontSize = hf < 1 ? "calc(clamp(1.9rem, 6vw, 2.8rem) * " + hf.toFixed(2) + ")" : "";
  tagText(document.querySelector("#guess"), sideOf(pick, "target"));
  document.querySelector("#board").innerHTML = "";
  document.querySelector("#msg").textContent = "";
  document.querySelector("#guess").value = "";
  document.querySelector("#guess").focus();
  if (gameKeyboard) gameKeyboard.refresh();
}

// Shows the result window after a word: colored title, the word pair in big letters,
// and the box change as two chips with an arrow in between.
function endOfGame(titel, oldBox, newBox, win) {
  locked = true;
  const dialog = document.querySelector("#correct");
  dialog.classList.toggle("win", win);    // the title bar is green after a win,
  dialog.classList.toggle("lose", !win);  // and red after a miss (see style.css)
  document.querySelector("#correct-title").textContent = titel;

  // word pair "hint - answer". Everything is added as text, so no HTML can sneak in
  const pair = document.querySelector("#correct-text");
  pair.innerHTML = "";
  const hintEl = document.createElement("span");
  hintEl.className = "pair-hint";
  hintEl.textContent = pick.hint;
  tagText(hintEl, sideOf(pick, "hint"));
  const dash = document.createElement("span");
  dash.className = "pair-dash";
  dash.textContent = " - ";
  const targetEl = document.createElement("span");
  targetEl.className = "pair-target";
  targetEl.textContent = secret;
  tagText(targetEl, sideOf(pick, "target"));
  pair.append(hintEl, dash, targetEl);
  const pf = sizeFactor(pick.hint + " " + secret);
  pair.style.fontSize = pf < 1 ? "calc(clamp(2rem, 8vw, 2.9rem) * " + pf.toFixed(2) + ")" : "";

  // box change: [Box 2] -> [Box 4]. The arrow is green when the word moved up, red when it moved down
  const direction = newBox > oldBox ? "up" : newBox < oldBox ? "down" : "same";
  const boxLine = document.querySelector("#correct-box");
  boxLine.innerHTML = "";
  const makeChip = (n) => {
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.textContent = "Box " + n;
    return chip;
  };
  const arrow = document.createElement("span");
  arrow.className = "arrow " + direction;
  arrow.textContent = "→";
  boxLine.append(makeChip(oldBox), arrow, makeChip(newBox));

  document.querySelector("#correct-note").textContent =
    direction === "up" ? "Moved up!" : direction === "down" ? "Moved down" : "Stays in this box";

  dialog.showModal();
}

// Compares a guess with the secret word and returns one status per letter:
// "correct" = right letter at the right place
// "present" = letter is in the word but at another place
// "absent"  = letter is not in the word (or all its copies are already used)
// Shared by the normal game and by stage 3 and 4 of the new words session.
// ----- long texts -----
// How much a text has to shrink so a long hint or answer fits: 1 = normal size, smaller for long phrases
// and for single long words. Text always wraps at the spaces; this only makes the letters smaller.
function sizeFactor(text) {
  const total = letters(text).length;
  const longest = Math.max(0, ...String(text).split(/\s+/).map((x) => letters(x).length));
  let f = 1;
  if (total > 14) f = Math.sqrt(14 / total);   // gentle: a long phrase wraps into lines anyway
  if (longest > 11) f = Math.min(f, 11 / longest);   // one long word cannot wrap, so it must get smaller
  return Math.max(0.45, f);
}

// ----- comparing guesses -----
// Apostrophes: phones and keyboards type different ones (' ’ ʼ ´ `). For the check they all count as the same letter.
// Everything else stays strict (upper/lower case, accents).
const APOSTROPHES = /[‘’ʼʹ´`′＇]/g;
function cmpForm(s) {
  return norm(s).replace(APOSTROPHES, "'");
}
// true when the guess is the secret word (apostrophe variants count as equal)
function sameText(a, b) {
  return cmpForm(a) === cmpForm(b);
}
// the guess as typed, but runs of spaces become one space
function cleanGuess(s) {
  return norm(String(s).trim()).replace(/\s+/g, " ");
}
const isSpace = (ch) => /^\s+$/.test(ch);

// Cuts a list of letters into words at the spaces. Returns [{start, letters}].
function splitWords(list) {
  const groups = [];
  let cur = null;
  list.forEach((ch, i) => {
    if (isSpace(ch)) { cur = null; return; }
    if (!cur) { cur = { start: i, letters: [] }; groups.push(cur); }
    cur.letters.push(ch);
  });
  return groups;
}

// Scores a guess. Returns one entry per letter of the guess: "correct", "present", "absent",
// and "space" for a space. Words are scored separately: word 1 of the guess against word 1 of the answer,
// word 2 against word 2 and so on. So a word that is right but sits at another place in the line still gets all green.
function scoreGuess(guess, secret) {
  // compared letter by letter, where a "letter" is what a person sees (see letters())
  const g = letters(guess);
  const gw = splitWords(g);
  const sw = splitWords(letters(secret));
  const result = g.map((ch) => (isSpace(ch) ? "space" : "absent"));

  gw.forEach((grp, k) => {
    const want = sw[k] ? sw[k].letters.map(cmpForm) : [];
    const have = grp.letters.map(cmpForm);
    const left = want.slice();

    // Checks for correct letters
    have.forEach((c, i) => {
      if (c === want[i]) {
        result[grp.start + i] = "correct";
        left[i] = null;
      }
    });
    // Checks for letters in word but wrong position
    have.forEach((c, i) => {
      if (c === want[i]) return;
      const j = left.indexOf(c);
      if (j !== -1) {
        result[grp.start + i] = "present";
        left[j] = null;
      }
    });
  });
  return result;
}

// Empty boxes for letters that are still missing, but only behind words that are right so far:
// inWord[k] = boxes behind word k of the guess, tail = lengths of whole words that are missing at the end.
function missingBoxes(guess, secret, result) {
  const gw = splitWords(letters(guess));
  const sw = splitWords(letters(secret));
  const out = { inWord: [], tail: [] };
  let allDone = true;
  gw.forEach((grp, k) => {
    const full = grp.letters.every((_, i) => result[grp.start + i] === "correct");
    const len = sw[k] ? sw[k].letters.length : 0;
    out.inWord[k] = full && len > grp.letters.length ? len - grp.letters.length : 0;
    if (!full || len !== grp.letters.length) allDone = false;
  });
  if (allDone && sw.length > gw.length) out.tail = sw.slice(gw.length).map((x) => x.letters.length);
  return out;
}

// Draws one guess as a row of colored cells. Each word is its own group, so a long line wraps at the spaces.
// "missing" (from missingBoxes) adds empty white boxes.
function addBoardRow(boardEl, guess, result, side = "target", missing = null) {
  const p = tagText(document.createElement("p"), side);
  const list = letters(guess);
  let group = null;
  let k = -1;
  const startGroup = () => { group = document.createElement("div"); group.className = "w"; p.appendChild(group); k++; };
  const addCell = (cls, text) => {
    const span = document.createElement("span");
    span.className = cls;
    span.textContent = text || "";
    group.appendChild(span);
  };
  const addEmpty = (n) => { for (let i = 0; i < n; i++) addCell("empty", ""); };
  for (let i = 0; i < list.length; i++) {
    if (result[i] === "space") { group = null; continue; }
    if (!group) {
      startGroup();
    }
    addCell(result[i], list[i]);
    // behind the last letter of a word: boxes for the letters of this word that are still missing
    const endOfWord = i + 1 >= list.length || result[i + 1] === "space";
    if (endOfWord && missing && missing.inWord[k]) addEmpty(missing.inWord[k]);
  }
  if (missing && missing.tail) {
    for (const n of missing.tail) { startGroup(); addEmpty(n); }
  }
  boardEl.appendChild(p);
  fitRow(p, boardEl);
}

// A long word must not run out of the board: the cells of this row get smaller until the longest word fits.
function fitRow(p, boardEl) {
  const avail = boardEl.clientWidth;
  if (!avail) return;   // board not visible (yet): keep the normal size
  const widest = () => Math.max(0, ...Array.from(p.children, (w) => w.offsetWidth));
  const w0 = widest();
  if (w0 <= avail) return;
  const ratio = Math.max(0.5, (avail / w0) * 0.97);   // not smaller than half: tiny letters can not be read
  p.style.setProperty("--cell", "calc(var(--cell-full) * " + ratio.toFixed(3) + ")");
  if (widest() > avail) p.classList.add("break");   // still too long: the word wraps inside
}

function guessing() {
  if (locked) return;
  const input = document.querySelector("#guess");
  // only the target is compared, exactly as written in the word list (but in the composed Unicode form)
  const guess = cleanGuess(input.value);

  if (guess.length === 0) {
    document.querySelector("#msg").textContent = "Enter a word";
    return;
  }

  const result = scoreGuess(guess, secret);
  addBoardRow(document.querySelector("#board"), guess, result, sideOf(pick, "target"), missingBoxes(guess, secret, result));

  count++;
  input.value = "";
  input.focus();

  // right word or out of tries: show window with both words and button for next game
  if (sameText(guess, secret) || count >= MAX_TRY) {
    const win = sameText(guess, secret);
    const { oldBox, newBox } = changeBox(pick, count, win);
    updateView();
    endOfGame(win ? "That was correct!" : "For next time. It's:", oldBox, newBox, win);
  }
}

//run with click
document.querySelector("#go").onclick = guessing;

//run with Enter
document.querySelector("#guess").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.isComposing) {   // not while an input method (Chinese, Japanese) is still composing
    // prevent closing correct window with same enter
    event.preventDefault();
    guessing();
  }
});

//new Game with click
document.querySelector("#correct").addEventListener("close", newGame);

//---------- vocabulary input ----------
// This whole section lets the user paste new words into a dialog.
// The words are added to the existing list and saved in the browser (localStorage).

// Turns pasted text into a list of {hint, target} objects.
// Expected format: one pair per line, separated by a semicolon or a tab.
// Example lines: "Fuss;foot"  or  "Fuss<Tab>foot"
// Trims text, makes it NFC and removes invisible left-to-right / right-to-left marks that come with
// text copied from websites. The joiners (ZWNJ, ZWJ) stay, Persian and Hindi need them.
function cleanText(s) {
  return norm(String(s || "").replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")).trim();
}

function parseVocab(text) {
  const result = [];
  for (const line of text.split("\n")) {
    // split at every tab or semicolon, trim spaces and drop empty pieces,
    // so a messy line like "a<Tab>;<Tab>b" still gives ["a", "b"]
    // also the Arabic semicolon (U+061B) and the full-width one (U+FF1B), which come with pasted lists in those scripts
    const parts = line.split(/[\t;\u061B\uFF1B]/).map((s) => cleanText(s)).filter(Boolean);
    // a line needs at least 2 pieces (hint + target), otherwise it is skipped
    if (parts.length >= 2) {
      result.push({ hint: parts[0], target: parts[1] });   // extra columns are ignored
    }
  }
  return result;
}

// Removes stray semicolons and spaces at the start/end of hint and target.
// Returns null if hint or target is empty afterwards.
// Used when loading, to repair entries saved by an older, buggy parser.
function cleanWord(w) {
  if (!w) return null;
  const strip = (s) => cleanText(String(s || "").replace(/^[\s;\u061B\uFF1B]+|[\s;\u061B\uFF1B]+$/g, ""));
  const hint = strip(w.hint);
  const target = strip(w.target);
  const topic = strip(w.topic).replace(/\s+/g, " ");   // may be empty for old words
  if (!hint || !target) return null;
  const out = topic ? { hint, target, topic } : { hint, target };
  out.id = typeof w.id === "string" && w.id ? w.id : newId();
  if (typeof w.course === "string" && w.course) out.course = w.course;   // the course this word came from
  // reverse cards (made automatically for silver words) keep the id of their original word
  if (w.rev === true && w.of) {
    out.rev = true;
    out.of = String(w.of);
  }
  return out;
}

// Saves the complete word list as JSON in the browser, so it survives a page reload.
function saveWords() {
  localStorage.setItem(WORDS_KEY, JSON.stringify(words));
}

// Loads the saved word list at startup.
// If nothing was saved yet, the default list at the top of this file stays active.
function loadWords() {
  try {
    const text = localStorage.getItem(WORDS_KEY);
    if (text) {
      const list = JSON.parse(text);
      if (Array.isArray(list)) {
        // repair old entries and remove invalid ones
        const cleaned = list.map(cleanWord).filter(Boolean);
        if (cleaned.length) {
          words = cleaned;
          saveWords();   // store the repaired list
        }
      }
      return;
    }
    // One-time migration: an older version stored the raw pasted text
    // under another key. Convert it to the new format and remove the old entry.
    const old = localStorage.getItem(OLD_VOCAB_KEY);
    if (old) {
      const parsed = parseVocab(old);
      if (parsed.length) {
        words = parsed;
        saveWords();
      }
      localStorage.removeItem(OLD_VOCAB_KEY);
    }
  } catch (err) {
    console.error("Load words failed:", err);
  }
}

// ----- grammar blocks -----
// A grammar block is a blue circle on the map with a text to read (no words). It sits after a subject or after another block:
// after = lower-case subject name, or "g:" + id of another block, or "" (at the start). A block without a place goes to the end.
// Item: {id, name, text: [paragraph, ...], after, course}. A word in *stars* is shown in italic (the language you learn).
const GRAMMAR_KEY = "wocable-grammar";
let grammar = loadGrammar();
function cleanGrammar(raw) {
  if (!raw || typeof raw !== "object" || typeof raw.name !== "string" || !raw.name.trim()) return null;
  const text = Array.isArray(raw.text) ? raw.text.filter((t) => typeof t === "string" && t.trim()).map((t) => t.trim()) : [];
  if (text.length === 0) return null;
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : newId(),
    name: raw.name.replace(/\s+/g, " ").trim(),
    text,
    after: typeof raw.after === "string" ? raw.after : "",
    course: typeof raw.course === "string" ? raw.course : ""
  };
}
function cleanGrammarList(list) {
  const ids = new Set();
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const g = cleanGrammar(raw);
    if (!g) continue;
    if (ids.has(g.id)) g.id = newId();
    ids.add(g.id);
    out.push(g);
  }
  return out;
}
function loadGrammar() {
  try { return cleanGrammarList(JSON.parse(localStorage.getItem(GRAMMAR_KEY))); } catch (err) { return []; }
}
function saveGrammar() {
  localStorage.setItem(GRAMMAR_KEY, JSON.stringify(grammar));
}

// ----- topics -----
// Every word belongs to one topic (a group like "Body1"). The map will later use topics as waypoints.
// A topic is just a name stored on the words. Names are compared without upper/lower case.

// All topic names in the order they first appear in the word list.
function topicNames() {
  const seen = new Set();
  const names = [];
  for (const w of words) {
    if (w.rev) continue;   // reverse cards are not part of a topic
    const key = w.topic.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      names.push(w.topic);
    }
  }
  return names;
}

// All words of one topic (name compared without upper/lower case).
function wordsInTopic(name) {
  const key = name.toLowerCase();
  return words.filter((w) => !w.rev && w.topic.toLowerCase() === key);   // reverse cards do not count
}

// Map from lower-case topic name to its spelling, so "body1" can be matched to the existing "Body1".
function topicSpelling() {
  return new Map(topicNames().map((n) => [n.toLowerCase(), n]));
}

// Cleans a typed topic name (extra spaces removed) and returns the spelling that already exists,
// if there is one. New names are added to the map, so the next call in the same batch agrees.
// Returns "" for an empty name.
function canonicalTopic(raw, spelling) {
  const t = String(raw || "").replace(/\s+/g, " ").trim();
  if (!t) return "";
  const key = t.toLowerCase();
  if (!spelling.has(key)) spelling.set(key, t);
  return spelling.get(key);
}

// Gives every word without a topic one. Old words are split into groups of TOPIC_MAX:
// "Grundwortschatz", "Grundwortschatz 2", ... in the order of the list.
function ensureTopics() {
  const missing = words.filter((w) => !w.topic);
  if (missing.length === 0) return;
  missing.forEach((w, i) => {
    const n = Math.floor(i / TOPIC_MAX);
    w.topic = n === 0 ? DEFAULT_TOPIC : DEFAULT_TOPIC + " " + (n + 1);
  });
  saveWords();
}

// Text about topics that have too few words, or "" if everything is fine.
function topicWarning() {
  const small = topicNames()
    .map((n) => [n, wordsInTopic(n).length])
    .filter(([, c]) => c < TOPIC_MIN);
  if (small.length === 0) return "";
  return "Subjects with fewer than " + TOPIC_MIN + " words: " +
    small.map(([n, c]) => n + " (" + c + ")").join(", ") + ".";
}

// Two words are the same only when hint AND answer are the same (so "Hund ; dog" and "🐶 ; dog" can both exist).
function pairKey(hint, target) {
  return fold(hint, "hint") + "\u0001" + fold(target);
}

// Fills the suggestion list of all topic fields (the <datalist id="topic-list">).
function updateTopicList() {
  const list = document.querySelector("#topic-list");
  if (!list) return;
  list.innerHTML = "";
  for (const n of topicNames()) {
    const option = document.createElement("option");
    option.value = n;
    list.appendChild(option);
  }
  renderTopicChips();
}

// "Add Vocabulary": the topic field has a drop-down list of the topics that still have room, with their word count.
// Topics with fewer than TOPIC_MIN words come first (they need words), then the rest A-Z. Full topics are not shown.
// Opening the list shows all of them; after typing it only shows the topics that match the text.
const topicInput = document.querySelector("#vocab-topic");
const topicDrop = document.querySelector("#vocab-topics");
let topicTyped = false;    // true after the user typed: then the list is filtered
let topicActive = -1;      // highlighted entry (arrow keys)

function renderTopicList() {
  const query = topicTyped ? fold(topicInput.value.trim()) : "";
  const entries = topicNames()
    .map((n) => ({ n, count: wordsInTopic(n).length }))
    .filter((e) => e.count < TOPIC_MAX && fold(e.n).includes(query))
    .sort((x, y) => (x.count < TOPIC_MIN ? 0 : 1) - (y.count < TOPIC_MIN ? 0 : 1) || x.n.localeCompare(y.n));
  topicDrop.innerHTML = "";
  topicActive = -1;
  if (!entries.length) {
    const li = document.createElement("li");
    li.className = "topic-none";
    li.textContent = topicTyped ? "No matching subject with room. A new name creates a new subject." : "No subject with room. Type a new name.";
    topicDrop.appendChild(li);
    return;
  }
  for (const e of entries) {
    const li = document.createElement("li");
    li.setAttribute("role", "option");
    li.dataset.topic = e.n;
    const name = document.createElement("span");
    name.textContent = e.n;
    const count = document.createElement("span");
    count.className = "topic-count" + (e.count < TOPIC_MIN ? " low" : "");
    count.textContent = e.count + "/" + TOPIC_MAX;
    li.append(name, count);
    li.addEventListener("mousedown", (ev) => { ev.preventDefault(); chooseTopic(e.n); });   // before the field loses the focus
    topicDrop.appendChild(li);
  }
}
function openTopicList() { renderTopicList(); topicDrop.hidden = false; }
function closeTopicList() { topicDrop.hidden = true; topicTyped = false; }
function chooseTopic(name) {
  topicInput.value = name;
  closeTopicList();
  document.querySelector("#vocab-text").focus();   // next: the words
}
// kept under the old name: other code refreshes the list after changes
function renderTopicChips() { if (!topicDrop.hidden) renderTopicList(); }

let quietFocus = false;   // true while the program puts the focus into the Subject field: the list stays closed
topicInput.addEventListener("focus", () => { if (quietFocus) return; topicTyped = false; openTopicList(); });
topicInput.addEventListener("click", () => { if (topicDrop.hidden) { topicTyped = false; openTopicList(); } });
topicInput.addEventListener("input", () => { topicTyped = true; openTopicList(); });
topicInput.addEventListener("blur", closeTopicList);
topicInput.addEventListener("keydown", (e) => {
  if (e.isComposing) return;
  const items = [...topicDrop.querySelectorAll("li[role=option]")];
  if (e.key === "Escape" && !topicDrop.hidden) {
    e.preventDefault();   // closes only the list, not the whole window
    closeTopicList();
  } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && items.length) {
    e.preventDefault();
    if (topicDrop.hidden) openTopicList();
    topicActive = (topicActive + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    items.forEach((li, i) => li.classList.toggle("active", i === topicActive));
    items[topicActive].scrollIntoView({ block: "nearest" });
  } else if (e.key === "Enter" && !topicDrop.hidden && topicActive >= 0 && items[topicActive]) {
    e.preventDefault();
    chooseTopic(items[topicActive].dataset.topic);
  }
});

let lastAddTopic = null;   // topic used for the last "Add words", suggested next time

// Click on "Add words": clear the text field and the message, then open the dialog.
document.querySelector("#open-vocab").addEventListener("click", (e) => {
  e.preventDefault();   // harmless for a button, keeps old links working
  document.querySelector("#vocab-text").value = "";
  document.querySelector("#vocab-msg").textContent = "";
  updateTopicList();
  // suggest the topic of the last add, or the topic of the newest word
  document.querySelector("#vocab-topic").value =
    lastAddTopic || (words.length ? words[words.length - 1].topic : DEFAULT_TOPIC);
  document.querySelector("#vocab-dialog").showModal();
  // the cursor starts in the Subject field (its text is selected, so typing replaces it); the list opens only on a click or on typing
  quietFocus = true;
  topicInput.focus();
  topicInput.select();
  quietFocus = false;
  closeTopicList();
});

// Click on "Close": close the dialog without changing anything.
document.querySelector("#vocab-cancel").addEventListener("click", () => {
  document.querySelector("#vocab-dialog").close();
});

// Click on "Add": parse the text and add the new words to the chosen topic.
// - Words that already exist (in any topic) are skipped, so their boxes are never reset.
// - A topic holds at most TOPIC_MAX words. Words that do not fit stay in the text field,
//   so they can be added to another topic right away.
document.querySelector("#vocab-save").addEventListener("click", () => {
  const msg = document.querySelector("#vocab-msg");
  const topic = canonicalTopic(document.querySelector("#vocab-topic").value, topicSpelling());
  if (!topic) {
    msg.textContent = "Please enter a subject.";
    return;
  }
  const parsed = parseVocab(document.querySelector("#vocab-text").value);
  if (!parsed.length) {
    msg.textContent = "No valid lines found.";
    return;
  }

  const knownBefore = new Set(topicNames().map((t) => t.toLowerCase()));   // subjects that exist before this add
  // set of all pairs we already have (lower case, so "House" and "house" count as the same word)
  // (reverse cards are not counted: a card may have the same answer as a normal word)
  const known = new Set(words.filter((w) => !w.rev).map((w) => pairKey(w.hint, w.target)));
  const fresh = [];     // words that are new (not in the list yet)
  let skipped = 0;      // words that already exist
  for (const w of parsed) {
    const key = pairKey(w.hint, w.target);
    if (known.has(key)) {
      skipped++;
      continue;
    }
    known.add(key);   // also catches duplicates inside the pasted text itself
    fresh.push(w);
  }

  // a NEW subject needs at least TOPIC_MIN words in the first go (an existing subject can be filled up later)
  const firstRoom = TOPIC_MAX - wordsInTopic(topic).length;
  if (wordsInTopic(topic).length === 0 && Math.min(fresh.length, firstRoom) < TOPIC_MIN) {
    msg.textContent = "A new subject needs at least " + TOPIC_MIN + " words. You have " + fresh.length +
      (skipped ? " new ones (" + skipped + " already in the list)" : "") + ". Add more lines and click Add again.";
    return;
  }
  if (fresh.length === 0) {
    msg.textContent = skipped + " already in the list. Nothing to add.";
    return;
  }

  // Fill the chosen subject. What does not fit goes to the next subject: "Basic" -> "Basic 2" -> "Basic 3" ...
  // (an existing "Basic 2" is filled first; a subject with fewer than TOPIC_MIN words has to be filled up before it can be learned)
  const spelling = topicSpelling();
  const placed = [];   // [{topic, count}] where the new words went
  let name = topic;
  let rest = fresh.slice();
  while (rest.length) {
    const room = TOPIC_MAX - wordsInTopic(name).length;
    const part = rest.splice(0, Math.max(0, room));
    if (part.length) {
      words.push(...part.map((w) => ({ id: newId(), hint: w.hint, target: w.target, topic: name })));
      placed.push({ topic: name, count: part.length });
    }
    if (rest.length) name = canonicalTopic(nextSubjectName(name), spelling);
  }
  saveWords();
  lastAddTopic = topic;
  // subjects that did not exist before get a circle: the map shows it as an event (see "newcircle" in showNextPeek)
  const newCircles = placed.map((p) => p.topic).filter((t) => !knownBefore.has(t.toLowerCase()));
  skipUnlockPeek = new Set(newCircles.map((t) => t.toLowerCase()));

  // the window closes; a bubble tells what happened
  document.querySelector("#vocab-dialog").close();
  const total = placed.reduce((sum, p) => sum + p.count, 0);
  const parts = [total + " added" + (placed.length === 1 ? ' to "' + placed[0].topic + '"' : "")];
  if (placed.length > 1) parts.push(placed.map((p) => p.count + ' to "' + p.topic + '"').join(", "));
  if (skipped) parts.push(skipped + " already in the list");
  let text = parts.join(", ") + ".";
  const small = placed.map((p) => p.topic).filter((t) => wordsInTopic(t).length < TOPIC_MIN);
  if (small.length) {
    text += ' "' + small[0] + '" needs ' + (TOPIC_MIN - wordsInTopic(small[0]).length) + " more words before you can learn it.";
  }
  updateTopicList();
  updateView();   // refresh the box counters and the map
  showPage("map");   // after adding you land on the map; the focus goes to the turtle when the windows are closed
  focusMapWanted = true;
  skipUnlockPeek = new Set();
  for (const t of newCircles) peekQueue.push({ kind: "newcircle", topic: t });
  toast(text, 8000);
});

// "Basic" -> "Basic 2", "Basic 2" -> "Basic 3": the name of the next subject when one is full.
function nextSubjectName(name) {
  const m = /^(.*?)(?:\s+(\d+))?$/.exec(name.trim());
  const base = m[1] || name.trim();
  return base + " " + (m[2] ? Number(m[2]) + 1 : 2);
}

// The Tab key in the word field types a tab (a separator between hint and answer), it does not leave the field.
// Shift+Tab still moves the focus away, so the keyboard user is never trapped.
document.querySelector("#vocab-text").addEventListener("keydown", (e) => {
  if (e.key !== "Tab" || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
  e.preventDefault();
  const t = e.target;
  t.setRangeText("\t", t.selectionStart, t.selectionEnd, "end");
  t.dispatchEvent(new Event("input", { bubbles: true }));   // so the keyboard follows the new column
});

//---------- word list: view, sort, edit, delete ----------
// The "All words" dialog has three modes:
//   "view"   - read-only table (hint, answer, box). Can be sorted and searched.
//   "delete" - a checkbox in front of each word; one button deletes all ticked words.
//   "edit"   - hint and answer become input fields; one "Save all" button stores all changes.

const listDialog = document.querySelector("#list-dialog");
let listMode = "view";     // current mode of the dialog
let listChanged = false;   // true if words were edited/deleted while the dialog was open
const selected = new Set();   // words that are ticked in delete mode
let shownWords = [];       // words currently visible in the table (after search + sort)
let rowChecks = [];        // delete mode: [{w, box}] one checkbox per visible row
let selectAllBox = null;   // delete mode: the "select all" checkbox in the table header
let editRows = [];         // edit mode: [{w, hintInput, targetInput}] one entry per visible row

// Shows a short status message inside the list dialog.
function listMessage(text) {
  document.querySelector("#list-msg").textContent = text;
}

// Returns the words that should be shown: filtered by the search field and sorted
// by the selected sort option. filter() creates a copy, so the real "words" order is untouched.
function visibleWords() {
  const q = norm(document.querySelector("#list-search").value.trim()).toLocaleLowerCase();
  const sort = document.querySelector("#list-sort").value;
  const has = (text) => norm(text).toLocaleLowerCase().includes(q);
  const subject = document.querySelector("#list-subject").value;   // "" = all subjects
  const list = words.filter((w) => (!subject || w.topic.toLowerCase() === subject.toLowerCase()) && (!q || has(w.hint) || has(w.target) || has(w.topic)));

  // alphabetical comparison that ignores upper/lower case and accents, using the rules of the language
  const alpha = (a, b, side) => {
    const code = langOf(side);
    return a.localeCompare(b, code === "other" ? undefined : code, { sensitivity: "base" });
  };

  list.sort((a, b) => {
    if (sort === "hint") return alpha(a.hint, b.hint, sideOf(a, "hint"));
    if (sort === "target") return alpha(a.target, b.target, sideOf(a, "target"));
    if (sort === "topic") return alpha(a.topic, b.topic, "hint") || alpha(a.hint, b.hint, sideOf(a, "hint"));
    const diff = boxFrom(a) - boxFrom(b);   // sort by box number
    // words in the same box are ordered alphabetically by their answer
    return (sort === "box-desc" ? -diff : diff) || alpha(a.target, b.target, sideOf(a, "target"));
  });
  return list;
}

// Small helper: adds one table cell (th or td) to a row.
// A string becomes plain text, an element (input, checkbox...) is inserted as it is.
// side ("hint" or "target", optional): language and direction of the text in this cell.
function addCell(tr, content, tag, side) {
  const cell = document.createElement(tag || "td");
  if (side) tagText(cell, side);
  if (typeof content === "string") cell.textContent = content;
  else if (content) cell.appendChild(content);
  tr.appendChild(cell);
}

// The drop-down "Subject": all subjects, then every subject. The choice stays if the subject still exists.
function fillSubjectFilter() {
  const select = document.querySelector("#list-subject");
  const before = select.value;
  const names = topicNames();
  select.innerHTML = "";
  const all = document.createElement("option");
  all.value = "";
  all.textContent = "All subjects";
  select.appendChild(all);
  for (const n of names) {
    const o = document.createElement("option");
    o.value = n;
    o.textContent = n;
    select.appendChild(o);
  }
  select.value = names.includes(before) ? before : "";
}

// Rebuilds the whole table for the current mode.
// Called when the dialog opens, when the mode changes and when sorting/searching changes.
function renderList() {
  fillSubjectFilter();
  shownWords = visibleWords();
  updateTopicList();   // suggestions for the topic fields of the edit mode
  rowChecks = [];
  editRows = [];
  selectAllBox = null;

  document.querySelector("#list-title").textContent =
    shownWords.length === words.length
      ? "All words (" + words.length + ")"
      : "All words (" + shownWords.length + " of " + words.length + ")";

  const table = document.querySelector("#list-table");
  table.innerHTML = "";

  // header row. In delete mode the first column holds the "select all" checkbox
  const head = document.createElement("tr");
  if (listMode === "delete") {
    selectAllBox = document.createElement("input");
    selectAllBox.type = "checkbox";
    selectAllBox.title = "Select all";
    selectAllBox.onchange = () => {
      // tick or untick every word that is currently visible
      for (const w of shownWords) {
        if (selectAllBox.checked) selected.add(w);
        else selected.delete(w);
      }
      syncDeleteUI();
    };
    addCell(head, selectAllBox, "th");
  }
  addCell(head, "Hint", "th");
  addCell(head, "Answer", "th");
  addCell(head, "Subject", "th");
  addCell(head, "Box", "th");
  table.appendChild(head);

  // one row per visible word
  for (const w of shownWords) {
    const tr = document.createElement("tr");

    // reverse cards have hint and answer swapped, so their languages are swapped as well
    const hs = sideOf(w, "hint"), ts = sideOf(w, "target");

    if (listMode === "delete") {
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = selected.has(w);
      box.onchange = () => {
        if (box.checked) selected.add(w);
        else selected.delete(w);
        syncDeleteUI();
      };
      rowChecks.push({ w, box });
      addCell(tr, box);
    }

    if (listMode === "edit") {
      // editable fields; their values are only read when "Save all" is clicked
      const hintInput = tagText(document.createElement("input"), hs);
      hintInput.value = w.hint;
      const targetInput = tagText(document.createElement("input"), ts);
      targetInput.value = w.target;
      let topicInput = null;   // the topic of a reverse card follows its original
      if (!w.rev) {
        topicInput = document.createElement("input");
        topicInput.value = w.topic;
        topicInput.setAttribute("list", "topic-list");   // suggests the existing topics
      }
      listKeyboard.bind(hintInput, () => hs);   // the keyboard of the window follows the field with the focus
      listKeyboard.bind(targetInput, () => ts);
      editRows.push({ w, hintInput, targetInput, topicInput });
      // reverse cards are marked with the arrow sign in front of the hint
      if (w.rev) {
        const holder = document.createElement("span");
        holder.className = "rev-mark";
        holder.append("\u2194 ", hintInput);
        addCell(tr, holder);
      } else {
        addCell(tr, hintInput);
      }
      addCell(tr, targetInput);
      addCell(tr, topicInput || w.topic);
    } else {
      addCell(tr, (w.rev ? "\u2194 " : "") + w.hint, "td", hs);
      addCell(tr, w.target, "td", ts);
      addCell(tr, w.topic);
    }

    // the box is display only; it changes by playing the game
    addCell(tr, String(boxFrom(w)));   // just the number; the column header says "Box"
    // a silver word in box 8 whose reverse card was deleted gets a button to make the card again
    const p = progress[w.id];
    if (listMode === "view" && !w.rev && p && p.silver && p.box === NUM_BOXES && !copyOf(w)) {
      const td = document.createElement("td");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "restore-card";
      btn.textContent = "\u2194 Restore card";
      btn.title = "Make the deleted reverse card again";
      btn.onclick = () => restoreCard(w);
      td.appendChild(btn);
      tr.appendChild(td);
    }
    table.appendChild(tr);
  }

  syncDeleteUI();
}

// Delete mode: keeps checkboxes and the button label in sync with the "selected" set.
// Only updates existing elements (no rebuild), so the scroll position stays.
function syncDeleteUI() {
  for (const r of rowChecks) r.box.checked = selected.has(r.w);
  if (selectAllBox) {
    selectAllBox.checked = shownWords.length > 0 && shownWords.every((w) => selected.has(w));
  }
  document.querySelector("#list-delete-confirm").textContent =
    "Delete selected (" + selected.size + ")";
}

// Switches the dialog to "view", "delete" or "edit":
// shows only the buttons that belong to that mode and rebuilds the table.
function setMode(mode) {
  listMode = mode;
  selected.clear();

  const show = (id, visible) => { document.querySelector(id).hidden = !visible; };
  show("#list-edit", mode === "view");
  show("#list-delete", mode === "view");
  show("#list-close", mode === "view");
  show("#list-hall", mode === "view" && hallUnlocked());
  show("#list-delete-confirm", mode === "delete");
  show("#list-save", mode === "edit");
  show("#list-cancel", mode !== "view");

  // Search is locked outside view mode so the user always sees every row
  // that a delete or save would affect. Sorting is locked in edit mode,
  // otherwise rows would jump around while typing.
  document.querySelector("#list-search").disabled = mode !== "view";
  document.querySelector("#list-sort").disabled = mode === "edit";
  document.querySelector("#list-subject").disabled = mode === "edit";

  renderList();
  listKeyboard.refresh();
}

// ---- the words of one box: a window that looks like the inside of a box ----
// A click on "Box n" lists the words in it. An empty box shows cobwebs and a small spider.
const boxDialog = document.querySelector("#box-dialog");
function openBox(n) {
  const list = words.filter((w) => boxFrom(w) === n)
    .sort((a, b) => a.topic.localeCompare(b.topic) || a.hint.localeCompare(b.hint));
  document.querySelector("#box-title").textContent = "Box " + n;
  document.querySelector("#box-sub").textContent =
    (n === 0 ? "New words that wait to be learned. " : "") + list.length + (list.length === 1 ? " word" : " words");
  const holder = document.querySelector("#box-list");
  holder.innerHTML = "";
  for (const w of list) {
    const line = document.createElement("div");
    line.className = "box-word";
    const hint = tagText(document.createElement("span"), "hint");
    hint.textContent = (w.rev ? "\u2194 " : "") + w.hint;   // the arrow marks a reverse card
    const target = tagText(document.createElement("span"), "target");
    target.textContent = w.target;
    const topic = document.createElement("span");
    topic.className = "box-topic";
    topic.textContent = w.topic;
    line.append(hint, " \u2192 ", target, topic);
    holder.appendChild(line);
  }
  document.querySelector("#box-empty").hidden = list.length > 0;
  holder.hidden = list.length === 0;
  boxDialog.showModal();
  document.querySelector("#box-close").focus();   // Enter closes the window
}
document.querySelector("#box-close").addEventListener("click", () => boxDialog.close());

// The Hall of Brain button appears with the first silver word (and stays)
const HALL_KEY = "wocable-hall";
function hallUnlocked() {
  try { if (localStorage.getItem(HALL_KEY) === "1") return true; } catch (err) { /* no storage */ }
  return words.some((w) => !w.rev && progress[w.id] && progress[w.id].silver);
}
function hallFlag() {
  try { return localStorage.getItem(HALL_KEY) === "1"; } catch (err) { return false; }
}
function unlockHall() {
  try { localStorage.setItem(HALL_KEY, "1"); } catch (err) { /* ignore */ }
}

// Hall of Brain: all silver and gold word pairs (a gold word is only listed under gold)
function openHall() {
  const originals = words.filter((w) => !w.rev && progress[w.id]);
  const gold = originals.filter((w) => progress[w.id].gold);
  const silver = originals.filter((w) => progress[w.id].silver && !progress[w.id].gold);
  const byHint = (a, b) => a.hint.localeCompare(b.hint, langOf("hint") === "other" ? undefined : langOf("hint"));
  document.querySelector("#hall-total").textContent = "Total: " + (silver.length + gold.length) + " word pairs";

  const box = document.querySelector("#hall-content");
  box.innerHTML = "";
  const section = (title, list, emptyText) => {
    const h = document.createElement("h4");
    h.textContent = title + " (" + list.length + ")";
    box.appendChild(h);
    if (!list.length) {
      const p = document.createElement("p");
      p.className = "hall-empty";
      p.textContent = emptyText;
      box.appendChild(p);
      return;
    }
    const ul = document.createElement("ul");
    ul.className = "hall-list";
    for (const w of list.sort(byHint)) {
      const li = document.createElement("li");
      const hint = tagText(document.createElement("span"), "hint");
      hint.textContent = w.hint;
      const target = tagText(document.createElement("span"), "target");
      target.textContent = w.target;
      const arrow = document.createElement("span");
      arrow.className = "hall-arrow";
      arrow.textContent = "\u2192";
      li.append(hint, arrow, target);   // three columns: the arrows of all rows are on one line
      ul.appendChild(li);
    }
    box.appendChild(ul);
  };
  section("\u{1F948} Silver", silver, "No silver words yet.");
  section("\u{1F947} Gold", gold, "No gold words yet.");
  document.querySelector("#hall-dialog").showModal();
}
document.querySelector("#list-hall").addEventListener("click", openHall);
document.querySelector("#hall-close").addEventListener("click", () => document.querySelector("#hall-dialog").close());

// Deletes all ticked words (after one confirmation) together with their saved boxes.
function deleteSelected() {
  const n = selected.size;
  if (n === 0) {
    listMessage("Nothing selected.");
    return;
  }
  if (!confirm("Delete " + n + " word(s)?")) return;

  // a deleted word takes its reverse card with it
  for (const w of [...selected]) {
    const cp = copyOf(w);
    if (cp) selected.add(cp);
  }
  for (const w of selected) {
    delete progress[w.id];   // forget its box; a re-added word starts in box 0 again
  }
  words = words.filter((w) => !selected.has(w));   // keep only the words that were not ticked
  saveProgress();
  saveWords();
  listChanged = true;
  updateView();   // refresh the box counters on the side
  setMode("view");
  listMessage(("Deleted " + n + " word(s). " + topicWarning()).trim());
}

// Saves all edits of the edit mode at once.
// Step 1 checks everything. If anything is wrong, nothing is saved.
// Step 2 applies all changes together.
function saveAll() {
  // remove red marks from a previous attempt
  for (const r of editRows) {
    r.hintInput.style.outline = "";
    r.targetInput.style.outline = "";
    if (r.topicInput) r.topicInput.style.outline = "";
  }

  // --- step 1: validate ---
  const newHint = new Map();     // word object -> hint after saving
  const newTarget = new Map();   // word object -> answer after saving
  const newTopic = new Map();    // word object -> topic after saving
  const spelling = topicSpelling();   // so "body1" becomes "Body1" if that topic already exists
  for (const r of editRows) {
    const hint = norm(r.hintInput.value.trim());
    const target = norm(r.targetInput.value.trim());
    const topic = r.topicInput ? canonicalTopic(r.topicInput.value, spelling) : r.w.topic;
    if (!hint || !target || !topic) {
      (!hint ? r.hintInput : !target ? r.targetInput : r.topicInput).style.outline = "2px solid red";
      listMessage("Hint, answer and subject must not be empty.");
      return;
    }
    newHint.set(r.w, hint);
    newTarget.set(r.w, target);
    newTopic.set(r.w, topic);
  }

  // the same pair (hint and answer) must not exist twice in the WHOLE list (also not against words that are not shown).
  // The same answer with another hint is fine. Reverse cards are not checked.
  const seen = new Map();   // pair -> word that uses it
  for (const w of words) {
    if (w.rev) continue;
    const hint = newHint.get(w) || w.hint;
    const target = newTarget.get(w) || w.target;
    const key = pairKey(hint, target);
    if (seen.has(key)) {
      // mark the edited row involved in the clash
      const row = editRows.find((r) => r.w === w) || editRows.find((r) => r.w === seen.get(key));
      if (row) row.targetInput.style.outline = "2px solid red";
      listMessage("This pair exists twice: " + hint + " ; " + target);
      return;
    }
    seen.set(key, w);
  }

  // no topic may end up with more than TOPIC_MAX words
  const topicCount = new Map();   // lower-case topic -> number of words after saving
  for (const w of words) {
    if (w.rev) continue;   // reverse cards do not count for the topic limit
    const t = (newTopic.get(w) || w.topic).toLowerCase();
    topicCount.set(t, (topicCount.get(t) || 0) + 1);
  }
  for (const [t, n] of topicCount) {
    if (n > TOPIC_MAX) {
      for (const r of editRows) {
        if (r.topicInput && newTopic.get(r.w).toLowerCase() === t) r.topicInput.style.outline = "2px solid red";
      }
      listMessage('Subject "' + (spelling.get(t) || t) + '" would have ' + n + " words (max " + TOPIC_MAX + ").");
      return;
    }
  }

  // --- step 2: apply ---
  // rows where hint, answer or topic really changed (case differences count as a change)
  const changed = editRows.filter((r) =>
    newHint.get(r.w) !== r.w.hint || newTarget.get(r.w) !== r.w.target ||
    newTopic.get(r.w) !== r.w.topic);
  if (changed.length === 0) {
    setMode("view");
    listMessage("No changes.");
    return;
  }

  // Progress is saved under the id of the word, so renaming a word keeps its box, silver and gold.
  for (const r of changed) {
    r.w.hint = newHint.get(r.w);
    r.w.target = newTarget.get(r.w);
    r.w.topic = newTopic.get(r.w);
  }

  saveProgress();
  saveWords();
  listChanged = true;
  updateView();
  setMode("view");
  listMessage(("Saved " + changed.length + " change(s). " + topicWarning()).trim());
}

// Click on "All words": reset search, show the read-only view and open the dialog.
document.querySelector("#open-list").addEventListener("click", (e) => {
  e.preventDefault();
  listChanged = false;
  document.querySelector("#list-search").value = "";
  document.querySelector("#list-subject").value = "";
  setMode("view");
  listMessage(topicWarning());   // e.g. a topic that has fewer than 5 words
  listDialog.showModal();
});

// Buttons of the three modes
document.querySelector("#list-edit").addEventListener("click", () => { setMode("edit"); listMessage(""); });
document.querySelector("#list-delete").addEventListener("click", () => { setMode("delete"); listMessage(""); });
document.querySelector("#list-cancel").addEventListener("click", () => { setMode("view"); listMessage(""); });   // discards unsaved edits / ticks
document.querySelector("#list-delete-confirm").addEventListener("click", deleteSelected);
document.querySelector("#list-save").addEventListener("click", saveAll);
document.querySelector("#list-close").addEventListener("click", () => listDialog.close());

// Changing the sort option or typing in the search field rebuilds the table
document.querySelector("#list-sort").addEventListener("change", renderList);
document.querySelector("#list-subject").addEventListener("change", renderList);
document.querySelector("#list-search").addEventListener("input", renderList);

// Runs whenever the list dialog closes (button or Escape key).
// If words were changed, start a fresh round so the current word is guaranteed to still exist.
listDialog.addEventListener("close", () => {
  if (listChanged) {
    listChanged = false;
    newGame();
  }
});

//---------- new words session ----------
// The "New words" button starts a learning session with a few words from box 0.
// Stage 1: read out loud   Stage 2: connect the words
// Stage 3: write the word  Stage 4: final test (the normal game)

const NEW_SESSION_SIZE = 5;   // how many new words are learned per session
// The button is locked when box 1 already has this many words: 30, and one more for every 10 words above 100 (own words, no reverse cards)
function box1Limit() {
  const total = words.filter((w) => !w.rev).length;
  return 30 + Math.floor(Math.max(0, total - 100) / 10);
}
const STAGE_NAMES = ["", "Read out loud", "Connect the words", "Write the word", "Final test"];

const newDialog = document.querySelector("#new-dialog");
let session = null;   // {topic, words, stage 1-4, index (stage 1), pending/queue (stage 3-4)}

// The hint is the most important word, so it is always the biggest text and bold.
function hintElement(text, baseEm = 2.6) {
  const el = document.createElement("div");
  el.textContent = text;   // text only, so no HTML can sneak in
  tagText(el, "hint");
  el.style.fontSize = (baseEm * sizeFactor(text)).toFixed(2) + "em";
  el.style.fontWeight = "bold";
  el.style.margin = "0.3em 0";
  return el;
}

// Returns a shuffled copy of a list (Fisher-Yates). The original list is not changed.
function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// How many words are currently in the given box.
function countInBox(n) {
  return words.filter((w) => boxFrom(w) === n).length;
}

// Decides if a session may start. Returns {ok: true/false, text: message for the user}.
function newWordsAvailability() {
  const fresh = countInBox(0);
  const box1 = countInBox(1);
  if (fresh === 0) {
    return { ok: false, text: "No new words yet. Add some with \"Add Vocabulary\"." };
  }
  if (box1 >= box1Limit()) {
    return { ok: false, text: "Box 1 has " + box1 + " words. Practice some of them first, then you can learn new words again (limit: " + box1Limit() + ")." };
  }
  // a topic needs at least TOPIC_MIN words before it can be learned
  const topic = nextNewTopic();
  const have = topic ? wordsInTopic(topic).length : 0;
  if (topic && have < TOPIC_MIN) {
    return { ok: false, text: 'Subject "' + topic + '" has only ' + have + " words. Add at least " + (TOPIC_MIN - have) + ' more with "Add Vocabulary" first.' };
  }
  return { ok: true, text: fresh + " new words waiting." };
}

// Updates the "New words" button and its bubble. Called at the end of updateView(), so it is always up to date.
// - The number in brackets is the amount of words in box 0.
// - The button looks dimmed ("locked") when no session can start.
// - The bubble text (shown on hover, see style.css) says why it is locked, or which topic is next.
function updateNewStatus() {
  const a = newWordsAvailability();
  const button = document.querySelector("#open-new");
  button.textContent = "New words (" + countInBox(0) + ")";
  button.classList.toggle("locked", !a.ok);
  document.querySelector("#new-status").textContent =
    a.ok ? 'Next subject: "' + nextNewTopic() + '"' : a.text;
}

// Shows the bubble for a few seconds. Needed on touch screens, where there is no hover.
let tipTimer = null;
function flashTip() {
  const tip = document.querySelector("#new-status");
  tip.classList.add("show");
  clearTimeout(tipTimer);
  tipTimer = setTimeout(() => tip.classList.remove("show"), 4000);
}

// The topic for the next session: the first topic that still has words in box 0.
function nextNewTopic() {
  return topicNames().find((n) => wordsInTopic(n).some((w) => boxFrom(w) === 0)) || null;
}

// Takes the next words of the given topic from box 0 in the order they were added (max NEW_SESSION_SIZE).
// A word is skipped if another chosen word has the same hint,
// because that would make "connect the words" ambiguous.
function pickSessionWords(topic) {
  const chosen = [];
  const hints = new Set();
  const targets = new Set();
  for (const w of words) {
    if (w.rev || w.topic !== topic || boxFrom(w) !== 0) continue;
    // upper/lower case counts as different (sie and Sie look different), only apostrophe variants are equal
    const h = cmpForm(w.hint);
    const t = cmpForm(w.target);
    if (hints.has(h) || targets.has(t)) continue;   // the same hint or answer twice would make "connect" unclear: later
    hints.add(h);
    targets.add(t);
    chosen.push(w);
    if (chosen.length === NEW_SESSION_SIZE) break;
  }
  return chosen;
}

// Starts a "new words" session for one topic (used by the top bar button and by the map).
function startNewWords(topic) {
  // also the map opens sessions: a topic with fewer than TOPIC_MIN words can not be learned yet
  const have = wordsInTopic(topic).length;
  if (have < TOPIC_MIN) {
    toast('Subject "' + topic + '" has only ' + have + " words. Add at least " + (TOPIC_MIN - have) + ' more with "Add Vocabulary" first.', 8000);
    return;
  }
  session = { topic, words: pickSessionWords(topic), stage: 1, index: 0 };
  newDialog.classList.remove("finished", "connect");
  newDialog.showModal();
  renderStage();
}

// Click on "New words": start a session if allowed, otherwise show the reason in the bubble.
document.querySelector("#open-new").addEventListener("click", (e) => {
  e.preventDefault();
  const a = newWordsAvailability();
  if (!a.ok) {
    flashTip();   // tell the user why it is locked
    return;
  }
  startNewWords(nextNewTopic());
});

// Draws the current stage into the dialog. Called at the start and after every step.
function renderStage() {
  const content = document.querySelector("#new-content");
  content.innerHTML = "";
  newDialog.classList.toggle("connect", session.stage === 2);   // stage 2: the buttons fill the space above the Stop button
  document.querySelector("#new-msg").textContent = "";
  document.querySelector("#new-progress").textContent = "";
  document.querySelector("#new-title").textContent =
    session.topic + " · Stage " + session.stage + "/4: " + STAGE_NAMES[session.stage];

  const next = document.querySelector("#new-next");
  next.hidden = false;
  next.textContent = "Next";
  document.querySelector("#new-stop").textContent = "Stop";

  if (session.stage === 1) renderReadAloud(content, next);
  else if (session.stage === 2) renderConnect(content, next);
  else renderWrite(content, next);   // stage 3 and 4 look similar

  // Next has the focus, so Enter goes on (and not to "Stop", which would close the window).
  // Stage 3 and 4 focus their input field themselves.
  if (session.stage === 1) next.focus();
}

// Stage 1: shows one word after the other with its translation.
// The user reads both out loud and clicks "Next".
function renderReadAloud(content, next) {
  const w = session.words[session.index];
  const last = session.index === session.words.length - 1;
  document.querySelector("#new-progress").textContent =
    "Word " + (session.index + 1) + " of " + session.words.length;

  const prompt = document.createElement("p");
  prompt.textContent = "Say both words out loud:";
  // both words are bold: the answer (what is to be learned) is the bigger one, the hint is smaller and above it
  const hint = hintElement(w.hint, 1.8);
  const answer = document.createElement("div");
  answer.style.fontSize = (2.6 * sizeFactor(w.target)).toFixed(2) + "em";
  answer.style.fontWeight = "bold";
  answer.style.margin = "0.3em 0";
  answer.textContent = w.target;   // textContent (not innerHTML), so special characters can never break the page
  tagText(answer, "target");
  content.appendChild(prompt);
  content.appendChild(hint);
  content.appendChild(answer);

  // the last word leads to the next exercise
  next.textContent = last ? "Next exercise" : "Next";
}

// Stage 2: hints on the left, answers on the right, both in random order.
// Click one word on each side. A correct pair flashes green and is then greyed out,
// a wrong pair is shown in red for a moment and then the marks disappear.
// When all pairs are found, the next exercise starts automatically.
function renderConnect(content, next) {
  next.hidden = true;   // not needed here: the next exercise starts automatically

  const n = session.words.length;
  const progressEl = document.querySelector("#new-progress");
  let matched = 0;
  let selLeft = null;    // currently marked word on the left side
  let selRight = null;   // currently marked word on the right side
  let busy = false;      // true while a wrong pair is shown in red (clicks are ignored)
  progressEl.textContent = "0 of " + n + " matched";

  const items = [];   // every button: {w: word object, side, el: button, done: true if matched}

  // sets the look of a button: "normal", "selected", "wrong" (red),
  // "right" (green flash after a correct pair) or "done" (greyed out)
  function paint(b, state) {
    b.el.style.background =
      state === "selected" ? "#cfe3ff" :
      state === "wrong" ? "#ffb3b3" :
      state === "right" ? "#b6f0b6" :
      state === "done" ? "#ddd" : "";
    b.el.style.opacity = state === "done" ? "0.45" : "";
    b.el.disabled = state === "done";   // a button is only disabled once it is greyed out
  }

  // builds one column of buttons
  function column(list, side) {
    const col = document.createElement("div");
    for (const w of list) {
      const el = document.createElement("button");
      el.textContent = side === "left" ? w.hint : w.target;
      tagText(el, side === "left" ? "hint" : "target");
      el.classList.add("connect-btn");   // the size is set by fitConnect() below
      el.style.display = "block";
      el.style.width = "100%";
      const b = { w, side, el, done: false };
      el.onclick = () => pressed(b);
      items.push(b);
      col.appendChild(el);
    }
    return col;
  }

  function pressed(b) {
    if (busy || b.done) return;
    // clicking a marked word again removes the mark; otherwise it replaces the mark on that side
    if (b.side === "left") selLeft = selLeft === b ? null : b;
    else selRight = selRight === b ? null : b;
    for (const x of items) {
      if (!x.done) paint(x, x === selLeft || x === selRight ? "selected" : "normal");
    }
    if (selLeft && selRight) checkPair();
  }

  // both sides are marked: is it the same word?
  function checkPair() {
    const pair = [selLeft, selRight];
    if (selLeft.w === selRight.w) {
      // correct pair: flash green and block further clicks on it
      for (const x of pair) { x.done = true; paint(x, "right"); }
      selLeft = null;
      selRight = null;
      matched++;
      progressEl.textContent = matched + " of " + n + " matched";
      // after the green flash the pair is greyed out
      setTimeout(() => { for (const x of pair) paint(x, "done"); }, 500);

      if (matched === n) {
        document.querySelector("#new-msg").textContent = "All words matched!";
        // go on to the next exercise automatically, after the last flash.
        // Only if the user did not leave this session in the meantime.
        const thisSession = session;
        setTimeout(() => {
          if (session === thisSession && session.stage === 2) {
            session.pending = session.words.slice();   // all words still have to be learned
            startStage(3);
          }
        }, 1100);
      }
    } else {
      busy = true;
      for (const x of pair) paint(x, "wrong");
      setTimeout(() => {
        for (const x of pair) paint(x, "normal");
        selLeft = null;
        selRight = null;
        busy = false;
      }, 600);
    }
  }

  const grid = document.createElement("div");
  grid.style.display = "grid";
  grid.style.gridTemplateColumns = "1fr 1fr";
  grid.style.gap = "24px";
  // each side gets its own random order
  grid.appendChild(column(shuffle(session.words), "left"));
  grid.appendChild(column(shuffle(session.words), "right"));
  content.appendChild(grid);
  fitConnect(grid);
  // the window may change its size (phone turned, keyboard): fit again
  const refit = () => { if (grid.isConnected) fitConnect(grid); else window.removeEventListener("resize", refit); };
  window.addEventListener("resize", refit);
}

// Makes the buttons of "Connect the words" as big as the screen allows, without scrolling:
// the sizes get smaller step by step until the Stop button is in view.
const CONNECT_SIZES = [
  { pad: 16, margin: 8, font: 1.5 },
  { pad: 12, margin: 6, font: 1.3 },
  { pad: 9, margin: 5, font: 1.15 },
  { pad: 6, margin: 4, font: 1.0 },
  { pad: 4, margin: 3, font: 0.9 },
  { pad: 3, margin: 2, font: 0.8 }
];
function fitConnect(grid) {
  const content = document.querySelector("#new-content");
  const buttons = grid.querySelectorAll(".connect-btn");
  for (const size of CONNECT_SIZES) {
    for (const el of buttons) {
      el.style.margin = size.margin + "px 0";
      el.style.padding = size.pad + "px 6px";
      el.style.fontSize = size.font + "em";
    }
    if (content.scrollHeight <= content.clientHeight + 1) return;
  }
}

// How stage 3 and 4 work together:
//   session.pending = words that are not learned yet (all of them at the start)
//   session.queue   = words still to do in the current exercise
// Stage 3: the letters of the answer are shown in random order. A word is done when it was
//          written correctly once. After MAX_TRY wrong tries the answer is shown and the
//          word moves to the end of the queue to be tried again.
// Stage 4: like the normal game. Correct within MAX_TRY tries: the word moves to box 1 right away
//          and is no longer pending. Wrong: the word stays pending.
// When the queue of stage 4 is empty, the words that are still pending go through
// stage 3 and then stage 4 again, until all words are learned.

// Starts stage 3 or 4 with all pending words in random order.
function startStage(stage) {
  session.stage = stage;
  session.queue = shuffle(session.pending);
  renderStage();
}

// Returns the letters of a word in random order (spaces are left out).
// If the random order happens to equal the word, it is shuffled again.
function scrambleLetters(target) {
  const list = letters(target).filter((c) => c !== " ");   // letters as a person sees them
  if (list.length < 2) return list;
  let mixed = shuffle(list);
  for (let i = 0; i < 10 && mixed.join("") === list.join(""); i++) {
    mixed = shuffle(list);
  }
  return mixed;
}

// A word passed stage 4: it moves to box 1 and is saved immediately,
// so nothing is lost if the user leaves the session in the middle.
function promote(w) {
  session.pending = session.pending.filter((x) => x !== w);
  progress[w.id] = { box: 1 };
  saveProgress();
  updateView();   // refresh the box counters and the "New words" button
}

// Stage 3 and 4: shows the first word of the queue and lets the user guess it.
function renderWrite(content, next) {
  const w = session.queue[0];
  const stage = session.stage;
  const msg = document.querySelector("#new-msg");
  next.hidden = true;   // appears when the word is finished
  document.querySelector("#new-progress").textContent =
    "Words left in this exercise: " + session.queue.length;

  const label = document.createElement("p");
  label.textContent = "Translate:";
  content.appendChild(label);
  content.appendChild(hintElement(w.hint));

  // stage 3 only: the letters of the answer in random order, one tile per letter.
  // While typing, a tile is greyed out for every letter that was already used.
  const tiles = [];   // [{letter, el}]
  let tileRow = null; // the row that holds the tiles (stage 3 only)
  if (stage === 3) {
    const lettersLabel = document.createElement("p");
    lettersLabel.textContent = "Use these letters:";
    content.appendChild(lettersLabel);
    const row = document.createElement("div");
    tileRow = row;
    tagText(row, "target");         // Arabic tiles start at the right
    row.style.fontSize = "1.1em";   // small on purpose: the hint and the written word are what counts
    row.style.margin = "0.3em 0";
    // one group of tiles per word of the answer, so a sentence is not one big heap of letters
    const wordsOfAnswer = w.target.split(/\s+/).filter(Boolean);
    row.style.display = "flex";
    row.style.flexWrap = "wrap";
    row.style.justifyContent = "center";
    row.style.gap = "0.4em 1.1em";
    wordsOfAnswer.forEach((part, group) => {
      const box = document.createElement("span");
      box.style.display = "inline-flex";
      box.style.flexWrap = "wrap";
      box.style.justifyContent = "center";
      for (const ch of scrambleLetters(part)) {
        // a button: a click types the letter (see below)
        const el = document.createElement("button");
        el.type = "button";
        el.className = "letter-tile";
        el.textContent = ch;
        el.style.display = "inline-block";
        el.style.minWidth = "1.3em";
        el.style.textAlign = "center";
        el.style.padding = "1px 5px";
        el.style.margin = "2px";
        el.style.border = "1px solid #888";
        el.style.borderRadius = "5px";
        tiles.push({ letter: ch, el, group });
        box.appendChild(el);
      }
      row.appendChild(box);
    });
    content.appendChild(row);
  }

  // board for the colored guesses. It uses the same classes as the normal board
  const board = document.createElement("div");
  board.id = "new-board";
  content.appendChild(board);

  const input = document.createElement("input");
  input.type = "text";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("autocapitalize", "off");   // upper/lower case matters
  tagText(input, "target");
  input.style.fontSize = "1.4em";
  input.style.width = "60%";
  input.style.marginRight = "10px";
  const go = document.createElement("button");
  go.textContent = "Go";
  // the input and Go are one row (hidden together when the word is finished)
  const inputRow = document.createElement("div");
  inputRow.append(input, go);
  content.appendChild(inputRow);
  const sessionKeyboard = createKeyboard(input, () => "target");
  // the keyboard button sits on its own line under the input field, the keyboard itself below it
  const toggleRow = document.createElement("div");
  toggleRow.appendChild(sessionKeyboard.toggle);
  content.appendChild(toggleRow);
  content.appendChild(sessionKeyboard.el);

  // greys out one tile for every typed letter (case matters, each tile can be used once)
  function updateTiles() {
    // typed word 1 uses up tiles of group 1, typed word 2 tiles of group 2 and so on
    const used = tiles.map(() => false);
    splitWords(letters(input.value)).forEach((typed, group) => {
      for (const ch of typed.letters) {
        const i = tiles.findIndex((t, k) => !used[k] && t.group === group && cmpForm(t.letter) === cmpForm(ch));
        if (i !== -1) used[i] = true;
      }
    });
    tiles.forEach((t, k) => {
      t.used = used[k];
      // used letters become very light (and crossed out), so the unused ones stand out
      t.el.style.opacity = used[k] ? "0.2" : "";
      t.el.style.background = used[k] ? "#ddd" : "";
      t.el.style.textDecoration = used[k] ? "line-through" : "";
    });
  }

  // a click on a tile types its letter at the cursor (a used tile does nothing)
  tiles.forEach((t) => {
    t.el.addEventListener("click", () => {
      if (finished || input.disabled || t.used) return;
      const from = input.selectionStart ?? input.value.length;
      const to = input.selectionEnd ?? input.value.length;
      input.value = input.value.slice(0, from) + t.letter + input.value.slice(to);
      const pos = from + t.letter.length;
      // on a phone the system keyboard should not pop up because of a tile
      if (!matchMedia("(pointer: coarse)").matches) { input.focus(); input.setSelectionRange(pos, pos); }
      updateTiles();
    });
  });

  let tries = 0;
  let finished = false;

  // called when the word is finished (right, or out of tries)
  // after a wrong word: both words are shown, like in the result window of the normal game
  function showPair() {
    const pair = document.createElement("div");
    pair.className = "fail-pair";
    const hint = tagText(document.createElement("span"), "hint");
    hint.textContent = w.hint;
    const arrow = document.createElement("span");
    arrow.textContent = "\u2192";
    const target = tagText(document.createElement("span"), "target");
    target.textContent = w.target;
    pair.append(hint, arrow, target);
    board.after(pair);   // right under the colored tries, where it is seen
  }

  function finish(ok) {
    finished = true;
    input.disabled = true;
    go.disabled = true;
    inputRow.hidden = true;            // no input line and no Go button any more: the word is finished
    toggleRow.hidden = true;
    if (tileRow) tileRow.style.opacity = "0.4";   // the letters are no longer needed
    sessionKeyboard.el.hidden = true;   // the word is finished: the keyboard is not needed any more
    sessionKeyboard.toggle.hidden = true;

    if (stage === 3) {
      if (ok) {
        session.queue.shift();   // done with this word
        msg.textContent = "Correct!";
      } else {
        session.queue.push(session.queue.shift());   // try again later
        msg.textContent = "You will try it again.";
        showPair();
      }
    } else {
      session.queue.shift();
      if (ok) {
        promote(w);
        msg.textContent = "Correct! " + w.target + " moves to box 1.";
      } else {
        msg.textContent = "You will practice it again.";
        showPair();
      }
    }

    // button text: "Finish" after the very last word, "Next exercise" when the queue is empty
    const allDone = stage === 4 && session.queue.length === 0 && session.pending.length === 0;
    next.textContent = allDone ? "Finish" : session.queue.length === 0 ? "Next exercise" : "Next";
    next.hidden = false;
    next.focus();   // so Enter continues
  }

  function submit() {
    if (finished) return;
    const guess = cleanGuess(input.value);   // upper/lower case must match
    if (!guess) {
      msg.textContent = "Enter a word";
      return;
    }
    tries++;
    const result = scoreGuess(guess, w.target);
    addBoardRow(board, guess, result, sideOf(w, "target"), missingBoxes(guess, w.target, result));
    input.value = "";
    updateTiles();   // all tiles are available again for the next try
    msg.textContent = "";
    if (sameText(guess, w.target)) finish(true);
    else if (tries >= MAX_TRY) finish(false);
    else input.focus();
  }

  go.onclick = submit;
  input.addEventListener("input", updateTiles);   // update the grey tiles while typing
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.isComposing) {   // not while an input method (Chinese, Japanese) is still composing
      event.preventDefault();   // do not trigger the button that gets focus afterwards
      submit();
    }
  });
  input.focus();
}

// All words are learned: shows a summary.
function finishSession() {
  const content = document.querySelector("#new-content");
  content.innerHTML = "";
  newDialog.classList.add("finished");   // style.css: summary card like the "That was correct" window
  document.querySelector("#new-next").hidden = true;
  document.querySelector("#new-stop").textContent = "Yay!";   // does the same as Close, looks happier
  document.querySelector("#new-stop").focus();                 // so Enter closes the window

  // card with a green title bar, same look as the result window of the normal game
  const card = document.createElement("div");
  card.className = "done-card";
  const title = document.createElement("h2");
  title.textContent = "Done!";
  card.appendChild(title);

  // every word as a big pair "hint - answer"
  for (const w of session.words) {
    const pair = document.createElement("div");
    pair.className = "done-pair";
    const hint = document.createElement("span");
    hint.textContent = w.hint;
    tagText(hint, "hint");
    const dash = document.createElement("span");
    dash.className = "pair-dash";
    dash.textContent = " - ";
    const target = document.createElement("span");
    target.textContent = w.target;
    tagText(target, "target");
    pair.append(hint, dash, target);
    card.appendChild(pair);
  }

  // box change for all words: [Box 0] -> [Box 1]
  const boxLine = document.createElement("div");
  boxLine.className = "done-box";
  const chip = (n) => {
    const c = document.createElement("span");
    c.className = "chip";
    c.textContent = "Box " + n;
    return c;
  };
  const arrow = document.createElement("span");
  arrow.className = "arrow up";
  arrow.textContent = "\u2192";
  boxLine.append(chip(0), arrow, chip(1));
  card.appendChild(boxLine);

  const note = document.createElement("p");
  note.className = "done-note";
  note.textContent = "Moved up!";
  // all words of the topic are learned: this is what opens the next circle on the map
  if (wordsInTopic(session.topic).every((w) => boxFrom(w) >= 1)) {
    note.textContent = 'Moved up! Subject "' + session.topic + '" is complete!';
  }
  card.appendChild(note);
  content.appendChild(card);
}

// Click on "Next": moves to the next word, the next exercise or the summary.
document.querySelector("#new-next").addEventListener("click", () => {
  if (!session) return;

  if (session.stage === 1) {
    if (session.index < session.words.length - 1) {
      session.index++;
    } else {
      session.stage = 2;
    }
    renderStage();
    return;
  }

  // stage 3 and 4: next word of the queue, or move on when the queue is empty
  if (session.queue.length > 0) renderStage();
  else if (session.stage === 3) startStage(4);
  else if (session.pending.length > 0) startStage(3);   // some words failed stage 4
  else finishSession();
});

// Enter always means "Next" in the session windows, so it never closes the window by accident.
// (Buttons and the input field handle Enter themselves.)
newDialog.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || ["BUTTON", "INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) return;
  const next = document.querySelector("#new-next");
  e.preventDefault();
  if (!next.hidden && !next.disabled) next.click();
  else if (newDialog.classList.contains("finished")) document.querySelector("#new-stop").click();   // the "Yay!" window
});

// Click on "Stop": leave the session at any time.
document.querySelector("#new-stop").addEventListener("click", () => newDialog.close());

// Runs when the dialog closes (Stop button or Escape key): forget the session.
newDialog.addEventListener("close", () => {
  session = null;
  updateNewStatus();
  renderMap();                                    // words may have reached box 1: maybe a new path opened
  // if the normal game had no words to ask, it can start now (words may have reached box 1)
  if (!pick) newGame();
});

//---------- backup: export and import ----------
// Words and progress only live in the browser storage of THIS page address.
// A backup is a text (JSON) with everything, so it can be saved, moved to another
// device or another address (for example from CodePen to a new place) and restored.

const backupDialog = document.querySelector("#backup-dialog");

function backupMessage(text) {
  document.querySelector("#backup-msg").textContent = text;
}

// Builds the backup text from the current words and progress.
function buildBackup() {
  return JSON.stringify({
    app: "turtlex",
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    settings,
    words,
    progress,
    grammar,
    map: mapState
  }, null, 1);
}

// Checks backup text. Returns {words, progress, map, settings} on success, or {error: "..."}.
// Nothing is changed here, so a broken backup can never damage the current data.
// Old backups (version 1) have no word ids and save the progress under the lower-case answer.
// They are converted here: every word gets an id and the progress moves to that id.
function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    return { error: "This is not a valid backup text." };
  }
  if (data && data.format === "turtlex-course") {
    return { error: 'This is a course, not a backup. Use "Add a course" in the window Add Vocabulary.' };
  }
  if (!data || (data.app !== "turtlex" && data.app !== "wocable") || !Array.isArray(data.words)) {
    return { error: "This does not look like a turtlex backup." };
  }
  const oldFormat = !(Number(data.version) >= 2);

  // clean the words; words without id get one; duplicate ids are fixed
  const ids = new Set();
  const list = [];
  const answers = new Set();   // only for normal words: the same pair twice is dropped (ignoring upper/lower case)
  for (const raw of data.words) {
    const w = cleanWord(raw);
    if (!w) continue;
    if (!w.rev) {
      const key = pairKey(w.hint, w.target);
      if (answers.has(key)) continue;
      answers.add(key);
    }
    if (ids.has(w.id)) w.id = newId();
    ids.add(w.id);
    list.push(w);
  }
  if (list.length === 0) return { error: "The backup contains no words." };

  // version 1: the link of a reverse card is the lower-case answer of its original, and progress
  // is saved under the lower-case answer. Turn both into ids.
  const src = data.progress && typeof data.progress === "object" ? data.progress : {};
  const prog = {};
  const addProgress = (id, entry) => {
    const box = entry && entry.box;
    if (!Number.isInteger(box) || box < 1 || box > NUM_BOXES) return;   // only whole numbers from 1 to NUM_BOXES
    prog[id] = { box };
    if (entry.silver === true) prog[id].silver = true;
    if (entry.gold === true) prog[id].gold = true;
  };
  if (oldFormat) {
    const byAnswer = new Map(list.map((w) => [w.target.toLowerCase(), w]));
    const originals = new Map(list.filter((w) => !w.rev).map((w) => [w.target.toLowerCase(), w]));
    for (const w of list) {
      if (!w.rev) continue;
      const orig = originals.get(w.of);
      w.of = orig ? orig.id : "";   // a card without its original is removed later
    }
    for (const key of Object.keys(src)) {
      const w = byAnswer.get(key.toLowerCase());
      if (w) addProgress(w.id, src[key]);
    }
  } else {
    for (const key of Object.keys(src)) {
      if (ids.has(key)) addProgress(key, src[key]);
    }
  }
  // map progress is optional (older backups have none)
  const m = data.map && typeof data.map === "object" ? data.map : {};
  const mapData = {
    unlocked: Array.isArray(m.unlocked) ? m.unlocked.filter((x) => typeof x === "string") : [],
    at: typeof m.at === "string" ? m.at : null,
    read: Array.isArray(m.read) ? m.read.filter((x) => typeof x === "string") : []
  };
  // language settings are optional too (older backups have none: they stay as they are)
  const settingsData = data.settings && typeof data.settings === "object" ? sanitizeSettings(data.settings) : null;
  return { words: list, progress: prog, map: mapData, settings: settingsData, grammar: cleanGrammarList(data.grammar) };
}

// Click on "Backup": open the dialog with an empty field.
document.querySelector("#open-backup").addEventListener("click", (e) => {
  e.preventDefault();
  document.querySelector("#backup-text").value = "";
  backupMessage("");
  // the tick box "save a backup first" starts with the setting; without words there is nothing to save
  document.querySelector("#backup-first").checked = settings.autoBackup;
  document.querySelector("#backup-first-row").hidden = words.length === 0;
  backupDialog.showModal();
});

document.querySelector("#backup-close").addEventListener("click", () => backupDialog.close());

// Downloads the backup text as a file. The name starts with the language pair, for example de_en_turtlex_export_2026-12-14.json.
// Returns the file name, or "" when no download is possible here.
function downloadBackupFile(text, fileName) {
  try {
    const name = fileName || settings.hintLang + "_" + settings.targetLang + "_turtlex_export_" + new Date().toISOString().slice(0, 10) + ".json";
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return name;
  } catch (err) {
    return "";
  }
}
// Before something replaces your words: saves a backup file of the current words (if the setting is on and there are words).
// Returns false when a backup was wanted but could not be saved and the person decided to stop.
function autoBackupBeforeReplace(wanted) {
  if (!wanted || words.length === 0 || tourRunIndex() !== null) return true;
  const name = downloadBackupFile(buildBackup());
  if (name) {
    toast("Backup saved as " + name + ".", 7000);
    return true;
  }
  return confirm("A backup file of your current words could not be saved here. Replace your words anyway?");
}

// Click on "Export": show the backup text, try to download it as a file and to copy it.
// Not every embedded page allows downloads, so the text always stays in the field to copy by hand.
document.querySelector("#backup-export").addEventListener("click", async () => {
  const text = buildBackup();
  const field = document.querySelector("#backup-text");
  field.value = text;
  const done = [];

  if (downloadBackupFile(text)) done.push("file download started");

  try {
    await navigator.clipboard.writeText(text);
    done.push("copied to the clipboard");
  } catch (err) { /* clipboard not allowed here */ }

  // something worked: the window closes. If neither download nor clipboard worked, it stays open
  // so the text in the field can be copied by hand.
  if (done.length) {
    backupDialog.close();
    return;
  }
  backupMessage("Backup created (" + words.length + " words). Nothing could be saved automatically: " +
    "copy the text in the field and keep it in a file.");
});

// Choosing a file puts its text into the field. Importing is a separate click.
document.querySelector("#backup-file").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  document.querySelector("#backup-text").value = await file.text();
  backupMessage("File loaded. Click Import to restore it.");
  e.target.value = "";   // allows choosing the same file again
});

// Click on "Import": replace ALL current words and progress with the backup.
document.querySelector("#backup-import").addEventListener("click", () => {
  const result = parseBackup(document.querySelector("#backup-text").value);
  if (result.error) {
    backupMessage(result.error);
    return;
  }
  // the tick box in the window decides for this import (its start value is the setting)
  const saveFirst = document.querySelector("#backup-first").checked && words.length > 0 && tourRunIndex() === null;
  if (!confirm("Replace your current " + words.length + " words and all progress with the backup (" +
      result.words.length + " words)?" + (saveFirst ? " A backup file of your current words is saved first." : ""))) return;
  if (!autoBackupBeforeReplace(saveFirst)) return;

  words = result.words;
  progress = result.progress;
  ensureTopics();                                  // old backups may have words without topic
  saveWords();
  saveProgress();
  grammar = result.grammar;
  saveGrammar();
  mapState = result.map;
  saveMapState();
  if (result.settings) {
    settings = result.settings;
    saveSettings();
    applyLanguageToPage();
  }
  localStorage.setItem(BOX0_MIGRATION_KEY, "1");   // the backup already has the box 0 system
  localStorage.setItem(SCHEMA_KEY, "2");           // and the id system
  lastWord = null;
  lastAddTopic = null;
  updateView();
  newGame();
  backupDialog.close();   // done: close the window
});

// ---------- courses ----------
// A course is a file (format "turtlex-course") with subjects (5 to 15 word pairs each) and grammar points, in learning order.
// Adding a course never replaces your words: new subjects go to the end of the map, words you already have are skipped.
const courseDialog = document.querySelector("#course-dialog");
const shareDialog = document.querySelector("#share-dialog");     // the menu with two buttons
const friendDialog = document.querySelector("#friend-dialog");   // add a list from a friend
const exportDialog = document.querySelector("#export-dialog");   // export your own words
// one message line in each of the two windows (courses / shared lists)
const courseMsg = (text) => { document.querySelector("#course-msg").textContent = text; document.querySelector("#share-msg").textContent = text; };

// Checks the course text. Returns {course} (cleaned) or {error: "..."}. Nothing is changed here.
function parseCourse(text) {
  let data;
  try { data = JSON.parse(text); } catch (err) { return { error: "This is not a valid course text." }; }
  if (data && (data.app === "turtlex" || data.app === "wocable") && Array.isArray(data.words)) {
    return { error: "This is a backup, not a course. Use Import / Export (top right) to restore a backup." };
  }
  if (!data || data.format !== "turtlex-course") return { error: "This does not look like a turtlex course." };
  if (Number(data.version) !== 1) return { error: "This course has a version that this page does not know (" + data.version + ")." };
  const str = (v) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
  const id = str(data.id);
  if (!id) return { error: "The course has no id." };
  if (!LANGUAGES[data.hintLang] || !LANGUAGES[data.targetLang]) return { error: "The course has an unknown language (hintLang / targetLang)." };
  if (!Array.isArray(data.subjects) || data.subjects.length === 0) return { error: "The course has no subjects." };
  const items = [];
  const names = new Set();
  for (const raw of data.subjects) {
    const name = str(raw && raw.name);
    if (!name) return { error: "A subject of the course has no name." };
    if (names.has(name.toLowerCase())) return { error: 'The name "' + name + '" is used twice in the course.' };
    names.add(name.toLowerCase());
    if (raw.type === "grammar") {
      const text = Array.isArray(raw.text) ? raw.text.filter((t) => typeof t === "string" && t.trim()).map((t) => t.trim()) : [];
      if (!text.length) return { error: 'The grammar point "' + name + '" has no text.' };
      items.push({ type: "grammar", name, text });
      continue;
    }
    if (!Array.isArray(raw.words)) return { error: 'The subject "' + name + '" has no words.' };
    const list = [];
    for (const wr of raw.words) {
      const w = cleanWord({ hint: wr && wr.hint, target: wr && wr.answer });
      if (!w) return { error: 'The subject "' + name + '" has a word with an empty hint or answer.' };
      list.push({ hint: w.hint, target: w.target });
    }
    if (list.length < TOPIC_MIN || list.length > TOPIC_MAX) {
      return { error: 'The subject "' + name + '" has ' + list.length + " words (" + TOPIC_MIN + " to " + TOPIC_MAX + " are allowed)." };
    }
    items.push({ type: "subject", name, words: list });
  }
  // "extends": the id (or a list of ids) of a smaller course that is the beginning of this one (for example the free starter)
  const ext = (Array.isArray(data.extends) ? data.extends : [data.extends]).map(str).filter(Boolean);
  return { course: {
    extends: ext,
    id, title: str(data.title) || id, description: str(data.description), hintLang: data.hintLang, targetLang: data.targetLang,
    level: str(data.level), author: str(data.author), license: str(data.license),
    // "revision": your own number for the state of the course (optional, shown in the list of courses)
    revision: str(typeof data.revision === "number" ? String(data.revision) : data.revision).slice(0, 10),
    items
  } };
}

const langPairName = (h, t) => LANGUAGES[h].name + " → " + LANGUAGES[t].name;

// Small flags for the course list (own drawings, so they look the same on every device).
// A language without a fitting flag (Arabic, Kurdish ...) gets none.
const FLAG_SVG = {
  en: '<rect width="60" height="40" fill="#012169"/><path d="M0 0L60 40M60 0L0 40" stroke="#fff" stroke-width="8"/><path d="M0 0L60 40M60 0L0 40" stroke="#C8102E" stroke-width="3"/><path d="M30 0V40M0 20H60" stroke="#fff" stroke-width="12"/><path d="M30 0V40M0 20H60" stroke="#C8102E" stroke-width="7"/>',
  de: '<rect width="60" height="13.4" fill="#000"/><rect y="13.3" width="60" height="13.4" fill="#DD0000"/><rect y="26.6" width="60" height="13.4" fill="#FFCE00"/>',
  fr: '<rect width="20" height="40" fill="#0055A4"/><rect x="20" width="20" height="40" fill="#fff"/><rect x="40" width="20" height="40" fill="#EF4135"/>',
  ru: '<rect width="60" height="13.4" fill="#fff"/><rect y="13.3" width="60" height="13.4" fill="#0039A6"/><rect y="26.6" width="60" height="13.4" fill="#D52B1E"/>',
  fi: '<rect width="60" height="40" fill="#fff"/><rect x="16" width="10" height="40" fill="#003580"/><rect y="15" width="60" height="10" fill="#003580"/>',
  fa: '<rect width="60" height="13.4" fill="#239F40"/><rect y="13.3" width="60" height="13.4" fill="#fff"/><rect y="26.6" width="60" height="13.4" fill="#DA0000"/>',
  mnk: '<rect width="60" height="13" fill="#CE1126"/><rect y="13" width="60" height="2" fill="#fff"/><rect y="15" width="60" height="10" fill="#0C1C8C"/><rect y="25" width="60" height="2" fill="#fff"/><rect y="27" width="60" height="13" fill="#3A7728"/>'
};
// the flag of a language as an element (an empty text when there is none)
function flagEl(code) {
  if (!FLAG_SVG[code]) return document.createTextNode("");
  const span = document.createElement("span");
  span.className = "flag";
  span.innerHTML = '<svg viewBox="0 0 60 40" width="20" height="13" aria-hidden="true">' + FLAG_SVG[code] + "</svg>";
  return span;
}
// "[flag] English → [flag] German" for the list of courses
function langPairEl(h, t) {
  const el = document.createElement("span");
  el.append(flagEl(h), " " + LANGUAGES[h].name + " → ", flagEl(t), " " + LANGUAGES[t].name);
  return el;
}
// a license without the web address (the full text is in the course file)
const shortLicense = (text) => String(text || "").replace(/\s*[–-]\s*https?:\/\/\S+/g, "").replace(/https?:\/\/\S+/g, "").trim();

// Opens the window of the courses and loads the list from the site (courses/index.json).
async function openCourseWindow() {
  document.querySelector("#course-text").value = "";
  courseMsg("");
  const box = document.querySelector("#course-list");
  box.innerHTML = '<p class="settings-note">Loading the courses ...</p>';
  courseDialog.showModal();
  let list = null;
  try {
    const res = await fetch("courses/index.json", { cache: "no-cache" });
    if (!res.ok) throw new Error("status " + res.status);
    const data = await res.json();
    list = Array.isArray(data.courses) ? data.courses.filter((c) => c && typeof c.file === "string" && LANGUAGES[c.hintLang] && LANGUAGES[c.targetLang]) : [];
  } catch (err) { /* offline, or the page is opened as a file: the list is not available */ }
  box.innerHTML = "";
  if (list === null) {
    box.innerHTML = '<p class="settings-note">The list of courses could not be loaded here. You can still add a course file below.</p>';
    return;
  }
  if (!list.length) { box.innerHTML = '<p class="settings-note">There are no courses on this site yet.</p>'; return; }
  for (const c of list) {
    const row = document.createElement("div");
    row.className = "course-row";
    const info = document.createElement("div");
    const title = document.createElement("b");
    title.textContent = String(c.title || c.id || c.file);
    const meta = document.createElement("div");
    meta.className = "settings-note";
    const revision = String(c.revision == null ? "" : c.revision).trim().slice(0, 10);
    const metaParts = [c.level, revision && "v" + revision, c.author && "by " + c.author, shortLicense(c.license)].filter(Boolean);
    meta.append(langPairEl(c.hintLang, c.targetLang));
    if (metaParts.length) meta.append(" · " + metaParts.join(" · "));
    info.append(title, meta);
    if (c.description) { const d = document.createElement("div"); d.textContent = String(c.description); info.appendChild(d); }
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "Add";
    btn.addEventListener("click", () => addCourseFromSite(c.file, btn));
    row.append(info, btn);
    box.appendChild(row);
  }
}

async function addCourseFromSite(file, btn) {
  courseMsg("");
  btn.disabled = true;
  try {
    const res = await fetch("courses/" + encodeURIComponent(file), { cache: "no-cache" });
    if (!res.ok) throw new Error("status " + res.status);
    await startCourseImport(await res.text());
  } catch (err) {
    courseMsg("The course could not be loaded. Check your connection and try again.");
  }
  btn.disabled = false;
}

// Parses the text and adds the course (asks first when the language pair is different).
async function startCourseImport(text) {
  const parsed = parseCourse(text);
  if (parsed.error) { courseMsg(parsed.error); return; }
  const course = parsed.course;
  let fresh = false;
  let switched = false;
  const samePair = settings.hintLang === course.hintLang && settings.targetLang === course.targetLang;
  if (!samePair) {
    if (words.length === 0) {
      switched = true;   // nothing to lose: the languages simply change
    } else {
      const answer = await askNewList(course);
      if (!answer.ok) return;
      if (!autoBackupBeforeReplace(answer.backup)) return;
      fresh = true;
    }
  }
  if (fresh) {
    words = []; progress = {}; grammar = [];
    mapState = { unlocked: [], at: null, read: [] };
    saveWords(); saveProgress(); saveGrammar(); saveMapState();
  }
  if (!samePair) {
    for (const side of ["hint", "target"]) {
      if (settings[side + "Lang"] !== course[side + "Lang"]) { settings[side + "Lang"] = course[side + "Lang"]; settings[side + "Dir"] = "auto"; }
    }
    saveSettings();
    applyLanguageToPage();
  }
  const report = mergeCourse(course);
  adoptSharedId(course);
  report.switched = switched;
  report.fresh = fresh;
  lastWord = null;
  lastAddTopic = null;
  updateTopicList();
  updateView();
  if (fresh || switched) newGame();
  if (courseDialog.open) courseDialog.close();
  if (shareDialog.open) shareDialog.close();
  if (friendDialog.open) friendDialog.close();
  if (exportDialog.open) exportDialog.close();
  document.querySelector("#vocab-dialog").close();
  showPage("map");
  showCourseReport(course, report);
}

// The window "another language pair". Returns a promise: {ok, backup}.
function askNewList(course) {
  const dlg = document.querySelector("#course-switch-dialog");
  document.querySelector("#course-switch-text").textContent =
    "This course is " + langPairName(course.hintLang, course.targetLang) + ". Your list is " + langPairName(settings.hintLang, settings.targetLang) +
    ". One list holds one language pair, so the course needs a new list. Your current list is not lost: it can be saved as a backup file, and you can import it again later.";
  document.querySelector("#course-first").checked = settings.autoBackup;
  return new Promise((resolve) => {
    const done = (ok) => {
      okBtn.removeEventListener("click", onOk);
      cancelBtn.removeEventListener("click", onCancel);
      dlg.removeEventListener("close", onClose);
      if (dlg.open) dlg.close();
      resolve({ ok, backup: document.querySelector("#course-first").checked && tourRunIndex() === null });
    };
    const okBtn = document.querySelector("#course-switch-ok");
    const cancelBtn = document.querySelector("#course-switch-cancel");
    const onOk = () => done(true);
    const onCancel = () => done(false);
    const onClose = () => done(false);   // Escape
    okBtn.addEventListener("click", onOk);
    cancelBtn.addEventListener("click", onCancel);
    dlg.addEventListener("close", onClose);
    dlg.showModal();
  });
}

// Puts the course into the list. Returns what happened (for the report).
// - a subject of this course that exists already (same name, words from this course) gets the new words
// - another subject with the same name is not touched: the course subject gets " (2)"
// - a word you already have (same hint and answer) in ANOTHER subject moves into the course subject and keeps its box,
//   so you do not learn it twice and the course subject keeps all its words. It only moves when its old subject keeps at least 5 words.
// - a new subject needs at least 5 words (new or moved), otherwise it is not added
// - new subjects and grammar points follow each other at the end of the map, in the order of the course
function mergeCourse(course) {
  const rep = { newSubjects: 0, newWords: 0, newGrammar: 0, updated: [], moved: [], low: [], removed: [], noRoom: [], notAdded: [], kept: 0 };
  // a smaller course that this one extends (the starter) belongs to it: its subjects and grammar points stay as they are
  const family = new Set([course.id, ...course.extends]);
  const byPair = new Map();   // pair -> the word you have
  for (const w of words) if (!w.rev) byPair.set(pairKey(w.hint, w.target), w);
  const nodes = buildMap().nodes;
  let prev = nodes.length ? nodes[nodes.length - 1].key : "";   // the course starts after the last circle
  const sources = new Set();   // subjects that gave words to the course
  const taken = new Set();     // subjects of the family that were matched already
  for (const item of course.items) {
    if (item.type === "grammar") {
      const first = item.text[0];
      const have = grammar.find((g) => (family.has(g.course) && (g.name.toLowerCase() === item.name.toLowerCase() || g.text[0] === first))
        || (g.name.toLowerCase() === item.name.toLowerCase() && g.text[0] === first));
      if (have) {
        if (family.has(have.course)) have.course = course.id;
        prev = "g:" + have.id;
        rep.kept++;
        continue;
      }
      const g = { id: newId(), name: item.name, text: item.text, after: prev, course: course.id };
      grammar.push(g);
      prev = "g:" + g.id;
      rep.newGrammar++;
      continue;
    }
    const spelling = topicSpelling();
    // a subject you have from this course (or from the starter of it): the same name, or mostly the same words
    const own = new Set(words.filter((w) => family.has(w.course) && !w.rev).map((w) => w.topic.toLowerCase()));
    let name = item.name;
    let merging = false;
    if (spelling.has(name.toLowerCase()) && own.has(name.toLowerCase()) && !taken.has(name.toLowerCase())) {
      merging = true;
      name = spelling.get(name.toLowerCase());
    } else {
      const pairs = new Set(item.words.map((w) => pairKey(w.hint, w.target)));
      const hits = new Map();
      for (const w of words) {
        if (w.rev || !family.has(w.course) || taken.has(w.topic.toLowerCase())) continue;
        if (pairs.has(pairKey(w.hint, w.target))) hits.set(w.topic, (hits.get(w.topic) || 0) + 1);
      }
      let best = null;
      for (const [topic, n] of hits) {
        const size = Math.min(wordsInTopic(topic).length, item.words.length);
        if (n >= Math.max(3, Math.ceil(size / 2)) && (!best || n > best.n)) best = { topic, n };
      }
      if (best) { merging = true; name = best.topic; }
      else if (spelling.has(name.toLowerCase())) {
        let n = 2;
        while (spelling.has((item.name + " (" + n + ")").toLowerCase())) n++;
        name = item.name + " (" + n + ")";
      }
    }
    if (merging) taken.add(name.toLowerCase());
    // sort the words of the course: new / moves here
    const fresh = [], moves = [];
    const seen = new Set();
    for (const w of item.words) {
      const key = pairKey(w.hint, w.target);
      if (seen.has(key)) continue;
      seen.add(key);
      const have = byPair.get(key);
      if (!have) { fresh.push(w); continue; }
      if (have.course && (family.has(have.course) || !have.course.startsWith(SHARED_PREFIX))) {   // a word of a course (this one, its starter, or another): it stays where it is. (A word of a shared list counts as your own.)
        if (family.has(have.course)) have.course = course.id;
        continue;
      }
      if (have.topic.toLowerCase() === name.toLowerCase()) have.course = course.id;   // your own word in the right subject: now part of the course
      else moves.push({ word: have, w });                                              // your own word in another subject: it moves here
    }
    let room = merging ? Math.max(0, TOPIC_MAX - wordsInTopic(name).length) : TOPIC_MAX;
    // moves first: these words exist already and would otherwise be missing in the subject
    const doMoves = moves.slice(0, room);
    room -= doMoves.length;
    const doFresh = fresh.slice(0, room);
    const total = doMoves.length + doFresh.length;
    if (merging) {
      for (const w of words) if (w.topic === name && family.has(w.course)) w.course = course.id;   // the subject now belongs to this course
    } else if (total < TOPIC_MIN) {   // too few words for a subject of its own: nothing is moved or added
      rep.notAdded.push({ name: item.name, have: item.words.length - fresh.length });
      continue;
    }
    for (const m of doMoves) {
      sources.add(m.word.topic);
      rep.moved.push({ subject: name, hint: m.word.hint, target: m.word.target, from: m.word.topic });
      m.word.topic = name;
      m.word.course = course.id;
    }
    for (const m of moves.slice(doMoves.length)) rep.noRoom.push({ subject: item.name, hint: m.w.hint, target: m.w.target });
    for (const w of fresh.slice(doFresh.length)) rep.noRoom.push({ subject: item.name, hint: w.hint, target: w.target });
    const added = doFresh.map((w) => ({ id: newId(), hint: w.hint, target: w.target, topic: name, course: course.id }));
    words.push(...added);
    for (const a of added) byPair.set(pairKey(a.hint, a.target), a);
    rep.newWords += added.length;
    if (merging) { if (total) rep.updated.push({ name, count: total }); else rep.kept++; }
    else rep.newSubjects++;
    prev = name.toLowerCase();
  }
  // subjects that gave words away: too small now (they can be filled up again), or empty (they leave the map)
  const gone = new Set();
  for (const t of sources) {
    const n = wordsInTopic(t).length;
    if (n === 0) { gone.add(t.toLowerCase()); rep.removed.push(t); }
    else if (n < TOPIC_MIN) rep.low.push({ name: t, count: n });
  }
  if (gone.size) {
    // grammar points that hung on an empty subject stay in their place: they move to the circle before it
    let kept = "";
    const key = new Map();
    for (const nd of nodes) {
      if (nd.type === "words" && gone.has(nd.key)) key.set(nd.key, kept);
      else kept = nd.key;
    }
    for (const g of grammar) if (key.has(g.after)) g.after = key.get(g.after);
  }
  saveWords();
  saveGrammar();
  return rep;
}


// ---------- export your own words as a course ----------
// Makes a course file (format "turtlex-course") from the subjects you wrote yourself, to give to friends.
// Never included: words that came from a course (also words you moved into a course subject), reverse cards, progress.
// A subject that contains words of a course is left out completely; so are subjects with fewer than 5 or more than 15 words.
const EXPORT_KEY = "wocable-export";
const EXPORT_DEFAULT_LICENSE = "Shared by a turtlex user";
function loadExportMeta() {
  let m = {};
  try { m = JSON.parse(localStorage.getItem(EXPORT_KEY)) || {}; } catch (err) { m = {}; }
  const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
  return {
    id: typeof m.id === "string" && /^[a-z0-9-]{6,40}$/.test(m.id) ? m.id : "shared-" + Math.random().toString(36).slice(2, 10),   // the same id for every export: an update from you is recognized
    title: str(m.title, 80), desc: str(m.desc, 200), level: str(m.level, 10), author: str(m.author, 60),
    license: typeof m.license === "string" ? m.license.slice(0, 200) : EXPORT_DEFAULT_LICENSE
  };
}
function saveExportMeta(m) { try { localStorage.setItem(EXPORT_KEY, JSON.stringify(m)); } catch (err) { /* ignore */ } }

// What would be exported: {subjects: [{name, words}], fromCourse: [names], size: [{name, count}]}
// Words of a shared list (id "shared-...", made by a turtlex user) may be shared on; words of a real course may not
function isSharedWord(w) { return !w.course || w.course.startsWith(SHARED_PREFIX); }
const SHARED_PREFIX = "shared-";

// Importing a shared list: your next export uses its id (and title), so friends get your changes as an update of the same list
function adoptSharedId(course) {
  if (!course.id.startsWith(SHARED_PREFIX)) return;
  const m = loadExportMeta();
  m.id = course.id;
  m.title = course.title;
  if (!m.desc) m.desc = course.description || "";
  saveExportMeta(m);
}

function exportPlan() {
  const plan = { subjects: [], fromCourse: [], size: [] };
  for (const name of topicNames()) {
    const list = words.filter((w) => !w.rev && w.topic.toLowerCase() === name.toLowerCase());
    if (!list.every(isSharedWord)) { plan.fromCourse.push(name); continue; }
    if (list.length < TOPIC_MIN || list.length > TOPIC_MAX) { plan.size.push({ name, count: list.length }); continue; }
    plan.subjects.push({ name, words: list.map((w) => ({ hint: w.hint, answer: w.target })) });
  }
  return plan;
}

// Fills the information line (what can be exported, what not)
function showExportInfo() {
  const plan = exportPlan();
  const count = plan.subjects.reduce((n, s) => n + s.words.length, 0);
  const parts = [];
  if (plan.subjects.length) parts.push("Can be exported: " + plan.subjects.length + (plan.subjects.length === 1 ? " subject" : " subjects") + " with " + count + (count === 1 ? " word." : " words."));
  else parts.push("Nothing to export yet: you need subjects with " + TOPIC_MIN + " to " + TOPIC_MAX + " words that you wrote yourself.");
  if (plan.fromCourse.length) parts.push("Not included (from a course): " + plan.fromCourse.join(", ") + ".");
  if (plan.size.length) parts.push("Not included (a subject needs " + TOPIC_MIN + " to " + TOPIC_MAX + " words): " + plan.size.map((s) => s.name + " (" + s.count + ")").join(", ") + ".");
  document.querySelector("#export-info").textContent = parts.join(" ");
  return plan;
}

function fillExportForm() {
  const m = loadExportMeta();
  document.querySelector("#export-title").value = m.title;
  document.querySelector("#export-desc").value = m.desc;
  document.querySelector("#export-level").value = m.level;
  document.querySelector("#export-author").value = m.author;
  document.querySelector("#export-license").value = m.license;
  document.querySelector("#export-msg").textContent = "";
  document.querySelector("#export-confirm").checked = false;
  showExportInfo();
}

document.querySelector("#export-course").addEventListener("click", () => {
  const msg = document.querySelector("#export-msg");
  const val = (id) => document.querySelector(id).value.replace(/\s+/g, " ").trim();
  const m = loadExportMeta();
  m.title = val("#export-title"); m.desc = val("#export-desc"); m.level = val("#export-level"); m.author = val("#export-author"); m.license = val("#export-license");
  saveExportMeta(m);
  const plan = showExportInfo();
  if (!m.title) { msg.textContent = "Please give your course a title."; document.querySelector("#export-title").focus(); return; }
  if (!plan.subjects.length) { msg.textContent = "There is nothing to export yet."; return; }
  // the person has to confirm every time that sharing these words is allowed
  const confirmBox = document.querySelector("#export-confirm");
  if (!confirmBox.checked) { msg.textContent = "Please tick the box to confirm you may share these words."; confirmBox.focus(); return; }
  const course = {
    format: "turtlex-course", version: 1, id: m.id, title: m.title, description: m.desc,
    hintLang: settings.hintLang, targetLang: settings.targetLang, level: m.level, author: m.author, license: m.license,
    subjects: plan.subjects
  };
  const text = JSON.stringify(course, null, 2);
  if (parseCourse(text).error) { msg.textContent = "The course could not be made: " + parseCourse(text).error; return; }   // should not happen
  const slug = m.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30) || "course";
  const name = downloadBackupFile(text, settings.hintLang + "_" + settings.targetLang + "_turtlex_course_" + slug + ".json");
  const count = plan.subjects.reduce((n, s) => n + s.words.length, 0);
  if (name) {
    // the exported words now belong to this shared list: an update that comes back from a friend finds its subjects again
    const exported = new Set(plan.subjects.map((s) => s.name.toLowerCase()));
    for (const w of words) if (!w.rev && !w.course && exported.has(w.topic.toLowerCase())) w.course = m.id;
    saveWords();
    confirmBox.checked = false;
  }   // the next export asks again
  msg.textContent = name ? "Saved " + name + ": " + plan.subjects.length + (plan.subjects.length === 1 ? " subject, " : " subjects, ") + count + (count === 1 ? " word." : " words.") : "The file could not be saved.";
});

// The window after the import: what was added and what was skipped.
function showCourseReport(course, rep) {
  const body = document.querySelector("#course-done-body");
  body.innerHTML = "";
  const line = (text, cls) => { const p = document.createElement("p"); p.textContent = text; if (cls) p.className = cls; body.appendChild(p); return p; };
  const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
  document.querySelector("#course-done-title").textContent = course.title;
  if (rep.fresh) line("A new list was started for this course (" + langPairName(course.hintLang, course.targetLang) + ").", "settings-note");
  else if (rep.switched) line("Your languages were set to " + langPairName(course.hintLang, course.targetLang) + ".", "settings-note");
  const parts = [];
  if (rep.newSubjects) parts.push(plural(rep.newSubjects, "subject", "subjects"));
  if (rep.newWords) parts.push(plural(rep.newWords, "word", "words"));
  if (rep.newGrammar) parts.push(plural(rep.newGrammar, "grammar point", "grammar points"));
  if (parts.length) line("Added " + parts.join(", ") + ". They are at the end of your map.");
  else if (!rep.moved.length) line("Nothing new: you already have everything of this course.");
  if (parts.length && rep.kept) line("Kept as they were: " + plural(rep.kept, "subject or grammar point", "subjects and grammar points") + " you already had from this course (for example from the starter).", "settings-note");
  if (rep.updated.length) line("Words were added to " + rep.updated.map((u) => '"' + u.name + '" (' + u.count + ")").join(", ") + ".");
  const detail = (summary, rows) => {
    const d = document.createElement("details");
    const s = document.createElement("summary");
    s.textContent = summary;
    const ul = document.createElement("ul");
    ul.className = "course-skipped";
    for (const r of rows) { const li = document.createElement("li"); li.textContent = r; ul.appendChild(li); }
    d.append(s, ul);
    body.appendChild(d);
  };
  if (rep.moved.length) detail(plural(rep.moved.length, "word", "words") + " you already had " + (rep.moved.length === 1 ? "was" : "were") + " moved into the course (their boxes stay)", rep.moved.map((s) => s.hint + " \u2192 " + s.target + ": " + s.from + " \u2192 " + s.subject));
  if (rep.low.length) line("These subjects gave words to the course and have fewer than " + TOPIC_MIN + " words now. Add words to them to learn them again: " + rep.low.map((l) => l.name + " (" + l.count + ")").join(", ") + ".", "settings-note");
  if (rep.removed.length) line("These subjects gave all their words to the course and are gone from the map: " + rep.removed.join(", ") + ".", "settings-note");
  if (rep.noRoom.length) detail(plural(rep.noRoom.length, "word", "words") + " did not fit (a subject holds " + TOPIC_MAX + " words)", rep.noRoom.map((s) => s.hint + " → " + s.target + " (" + s.subject + ")"));
  if (rep.notAdded.length && (parts.length || rep.moved.length)) line("Not added, because too few words were left for them: " + rep.notAdded.map((n) => n.name).join(", ") + ".", "settings-note");
  document.querySelector("#course-done-dialog").showModal();
  document.querySelector("#course-done-close").focus();
}
document.querySelector("#course-done-close").addEventListener("click", () => document.querySelector("#course-done-dialog").close());
document.querySelector("#open-course").addEventListener("click", openCourseWindow);
document.querySelector("#course-close").addEventListener("click", () => courseDialog.close());
// the shop with the full courses (a new tab; nothing is sent to Ko-fi before this click)
document.querySelector("#open-kofi-courses").addEventListener("click", () => window.open("https://ko-fi.com/turtlex_vocabulary/shop", "_blank", "noopener,noreferrer"));

// ---- the window "Share your own words": add the list of a friend / export your own words
document.querySelector("#open-share").addEventListener("click", () => {
  courseMsg("");
  shareDialog.showModal();
});
document.querySelector("#share-close").addEventListener("click", () => shareDialog.close());
// the two windows behind the menu: each has a Back button that returns to the menu
function openShareSub(dialog) {
  courseMsg("");
  shareDialog.close();
  dialog.showModal();
}
function backToShareMenu(dialog) {
  dialog.close();
  shareDialog.showModal();
}
document.querySelector("#open-friend").addEventListener("click", () => {
  document.querySelector("#share-text").value = "";
  openShareSub(friendDialog);
});
document.querySelector("#open-export").addEventListener("click", () => {
  fillExportForm();
  openShareSub(exportDialog);
});
document.querySelector("#friend-back").addEventListener("click", () => backToShareMenu(friendDialog));
document.querySelector("#export-back").addEventListener("click", () => backToShareMenu(exportDialog));
document.querySelector("#share-from-text").addEventListener("click", () => {
  courseMsg("");
  const text = document.querySelector("#share-text").value.trim();
  if (!text) { courseMsg("Paste the list text or choose a file first."); return; }
  startCourseImport(text);
});
document.querySelector("#share-file").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  courseMsg("");
  startCourseImport(await file.text());
});
document.querySelector("#course-from-text").addEventListener("click", () => {
  courseMsg("");
  const text = document.querySelector("#course-text").value.trim();
  if (!text) { courseMsg("Paste the course text or choose a file first."); return; }
  startCourseImport(text);
});
// choosing a file adds it right away
document.querySelector("#course-file").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  e.target.value = "";   // allows choosing the same file again
  if (!file) return;
  courseMsg("");
  startCourseImport(await file.text());
});

//---------- id migration ----------
// One-time step for the id update: every word gets an id, and the saved progress moves from
// "lower-case answer" to "word id". Reverse cards point to the id of their original.
// Runs on every start but only does something once (the schema number is saved afterwards).
function migrateToIds() {
  try {
    let changed = false;
    for (const w of words) {
      if (!w.id) { w.id = newId(); changed = true; }
    }
    if (localStorage.getItem(SCHEMA_KEY) !== "2") {
      const byAnswer = new Map(words.map((w) => [w.target.toLowerCase(), w]));
      const originals = new Map(words.filter((w) => !w.rev).map((w) => [w.target.toLowerCase(), w]));
      const moved = {};
      for (const key of Object.keys(progress)) {
        const w = byAnswer.get(key);
        if (w) moved[w.id] = progress[key];
      }
      progress = moved;
      for (const w of words) {
        if (!w.rev) continue;
        const orig = originals.get(w.of);
        w.of = orig ? orig.id : "";
      }
      saveProgress();
      changed = true;
      localStorage.setItem(SCHEMA_KEY, "2");
    }
    if (changed) saveWords();
  } catch (err) {
    console.error("Id migration failed:", err);
  }
}

//---------- box 0 migration ----------
// One-time step for the box 0 update: before this update, words without a saved
// entry counted as box 1. Now they would count as box 0 (new words).
// So the first time the new version runs, every existing word without an entry
// gets an explicit entry for box 1. Words added later stay in box 0.
function migrateToBox0() {
  try {
    if (localStorage.getItem(BOX0_MIGRATION_KEY)) return;   // already done
    for (const w of words) {
      if (!progress[w.id]) progress[w.id] = { box: 1 };
    }
    saveProgress();
    localStorage.setItem(BOX0_MIGRATION_KEY, "1");   // remember that it was done
  } catch (err) {
    console.error("Box 0 migration failed:", err);
  }
}

//---------- logo ----------
// The logo is the word turtlex as letter tiles (colors are set in style.css).
// Every element with the class "logo" (top bar and the big dialogs) gets the same tiles:
// the W is light green ("logo-w"), all other tiles have the color of the page ("logo-rest").
function buildLogos() {
  document.querySelectorAll(".logo").forEach((el) => {
    el.innerHTML = "";
    "turtlex".split("").forEach((letter, i) => {
      const tile = document.createElement("span");
      tile.className = i === 0 ? "logo-w" : "logo-rest";
      tile.textContent = letter;
      el.appendChild(tile);
    });
  });
}


//---------- map ----------
// The map is used to add new words. Every topic is a circle on a straight line going down.
// A circle opens when all words of the topic above it are at least in box 1. Opened circles stay open.
// Colors: red = locked, green = new words waiting, dark violet = nothing new left.

const MAP_KEY = "wocable-map";
const ROW_H = 78;                // height of one row in px (must match --row in style.css)
const MAP_PAD = 26;              // space above the first row in px (must match style.css)
let mapState = loadMapState();   // {unlocked: [keys of opened circles], at: key of the circle where the turtle stands, read: [ids of read grammar blocks]}
let currentMap = null;           // {nodes: [{topic, requires: [topic names]}]}, built from the current topics
let playerIdx = null;            // index of the circle the turtle stands on
let walking = false;             // true while the turtle is moving, ignores clicks
const mapEl = document.querySelector("#map");
const mapScroll = document.querySelector("#map-scroll");   // the scrolling frame around the map
const popEl = document.querySelector("#node-pop");         // window of one circle
const miniEl = document.querySelector("#minimap");
let mapBaseHeight = 0;           // height of the map itself in px (without the window)

function loadMapState() {
  try {
    const raw = JSON.parse(localStorage.getItem(MAP_KEY));
    if (raw && Array.isArray(raw.unlocked)) return { unlocked: raw.unlocked, at: raw.at || null, read: Array.isArray(raw.read) ? raw.read : [] };
  } catch (err) { /* no saved map yet */ }
  return { unlocked: [], at: null, read: [] };
}
function saveMapState() {
  localStorage.setItem(MAP_KEY, JSON.stringify(mapState));
}

// One circle per subject, in the order of the subjects, with the grammar blocks at their places. Each circle needs the one before it.
// Node: {type: "words", key, topic, number} or {type: "grammar", key: "g:" + id, id, name, topic: name}. key is what is saved in mapState.
function buildMap() {
  const nodes = [];
  const placed = new Set();
  const addAfter = (key) => {
    for (const g of grammar) {
      if (placed.has(g.id) || g.after !== key) continue;
      placed.add(g.id);
      nodes.push({ type: "grammar", key: "g:" + g.id, id: g.id, name: g.name, topic: g.name, text: g.text });
      addAfter("g:" + g.id);
    }
  };
  addAfter("");
  for (const topic of topicNames()) {
    nodes.push({ type: "words", key: topic.toLowerCase(), topic });
    addAfter(topic.toLowerCase());
  }
  for (const g of grammar) {   // a block whose place does not exist any more goes to the end
    if (placed.has(g.id)) continue;
    placed.add(g.id);
    nodes.push({ type: "grammar", key: "g:" + g.id, id: g.id, name: g.name, topic: g.name, text: g.text });
    addAfter("g:" + g.id);
  }
  let number = 0;
  nodes.forEach((nd, i) => {
    if (nd.type === "words") nd.number = ++number;   // only subjects are numbered
    nd.requires = i > 0 ? [nodes[i - 1]] : [];
  });
  return { nodes };
}

// The circle before is finished: all its words are at least in box 1, or its grammar text was read.
function requirementsDone(node) {
  return node.requires.every((r) => {
    if (r.type === "grammar") return mapState.read.includes(r.id);
    const list = wordsInTopic(r.topic);
    return list.length > 0 && list.every((w) => boxFrom(w) >= 1);
  });
}

function isUnlocked(i) {
  return i === 0 || mapState.unlocked.includes(currentMap.nodes[i].key);
}
// What is missing for a locked circle (for the message).
function lockText(nd) {
  const r = nd.requires[0];
  if (r && r.type === "grammar") return "\u{1F512} Locked: read \"" + r.name + "\" first.";
  return "\u{1F512} Locked: learn all words of \"" + (r ? r.topic : "") + "\" first (box 1 or higher).";
}

// Unlocks every circle whose requirements are done (and remembers it). Returns the new ones (nodes).
function updateUnlocks() {
  const fresh = [];
  currentMap.nodes.forEach((nd, i) => {
    if (!isUnlocked(i) && requirementsDone(nd)) {
      mapState.unlocked.push(nd.key);
      fresh.push(nd);
    }
  });
  if (fresh.length) saveMapState();
  return fresh;
}

// How a circle looks: state (css class), text in the circle, the lines under the name, silver and gold fill (in %).
// forceOpen: look as if it was open (for the peek window of an opening circle).
function nodeLook(i, forceOpen) {
  const nd = currentMap.nodes[i];
  const open = forceOpen || isUnlocked(i);
  if (nd.type === "grammar") {
    const read = mapState.read.includes(nd.id);
    return { state: !open ? "locked" : read ? "grammar read" : "grammar", dot: !open ? "\u{1F512}" : read ? "\u{1F4D6}" : "\u{1F4D5}", name: nd.name,   // closed book = not read yet, open book = read
      lines: [!open ? "locked" : read ? "grammar \u00B7 read" : "grammar \u00B7 new"], gold: 0, silver: 0 };
  }
  const p = topicProgress(nd.topic);
  const fresh0 = wordsInTopic(nd.topic).filter((w) => boxFrom(w) === 0).length;
  const lines = [!open ? "locked" : fresh0 > 0 ? fresh0 + " new words waiting" : p.learned + " / " + p.total + " in practice"];
  if (open && p.silver > 0) lines.push(p.silver + " silver" + (p.gold > 0 ? " \u00B7 " + p.gold + " gold" : ""));
  const total = Math.max(1, p.total);
  return { state: !open ? "locked" : fresh0 > 0 ? "has-new" : "done", dot: open ? String(nd.number) : "\u{1F512}", name: nd.topic,
    lines, gold: open ? p.gold / total * 100 : 0, silver: open ? p.silver / total * 100 : 0 };
}

// Learned = in box 1 or higher.
function topicProgress(topic) {
  const list = wordsInTopic(topic);
  const flag = (w, name) => !!(progress[w.id] && progress[w.id][name]);
  return {
    total: list.length,
    learned: list.filter((w) => boxFrom(w) >= 1).length,
    silver: list.filter((w) => flag(w, "silver")).length,   // includes the gold words
    gold: list.filter((w) => flag(w, "gold")).length
  };
}

// Puts the turtle next to its circle.
function placeTurtle(el) {
  el.style.top = (MAP_PAD + playerIdx * ROW_H + 12) + "px";
  updateMiniMe();
}

// Scrolls the map frame so the turtle is in the middle (not the whole page, only the map).
function scrollToTurtle(smooth) {
  const top = MAP_PAD + playerIdx * ROW_H + ROW_H / 2 - mapScroll.clientHeight / 2;
  mapScroll.scrollTo({ top: Math.max(0, top), behavior: smooth ? "smooth" : "auto" });
}

// Draws the whole map again (line, circles, names, turtle). Cheap, so it is called whenever something changes.
function renderMap() {
  currentMap = buildMap();
  const fresh = updateUnlocks();
  const nodes = currentMap.nodes;
  document.querySelector("#map-empty").hidden = nodes.length > 0;

  // start position: the saved circle, or the first one
  if (playerIdx === null) {
    playerIdx = nodes.findIndex((nd) => nd.key === String(mapState.at).toLowerCase());
  }
  if (playerIdx < 0 || playerIdx >= nodes.length || !isUnlocked(playerIdx)) playerIdx = 0;

  closePop();   // the map changes: an open window would show old words
  mapEl.innerHTML = "";
  mapBaseHeight = MAP_PAD * 2 + nodes.length * ROW_H;
  mapEl.style.height = mapBaseHeight + "px";

  const line = document.createElement("div");
  line.className = "map-line";
  line.style.top = (MAP_PAD + ROW_H / 2) + "px";
  line.style.height = Math.max(0, (nodes.length - 1) * ROW_H) + "px";
  mapEl.appendChild(line);

  nodes.forEach((nd, i) => {
    const look = nodeLook(i);
    const row = peekRow(MAP_PAD + i * ROW_H, look.state, look.dot, look.name, look.lines, look.gold, look.silver);
    row.dataset.index = i;
    mapEl.appendChild(row);
  });

  const turtle = document.createElement("div");
  turtle.className = "player";
  turtle.textContent = "\u{1F422}";   // turtle
  placeTurtle(turtle);
  mapEl.appendChild(turtle);
  layoutMap();

  // a circle that was just created by "Add Vocabulary" has its own event, so it gets no "path opened" window
  const announce = fresh.filter((nd) => !skipUnlockPeek.has(nd.key));
  if (announce.length) {
    document.querySelector("#map-msg").textContent = "\u{1F389} New path opened: " + announce.map((nd) => nd.topic).join(", ") + "!";
    if (mapReady) {
      for (const nd of announce) peekQueue.push({ kind: "unlock", topic: nd.topic, key: nd.key });
      flushToasts();
    }
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Click or tap on a circle: the turtle walks there row by row, then the window of the circle opens.
// Locked (red) circles can not be visited: a short message tells what is missing.
async function walkToNode(i, openAfter = true) {
  if (walking) return;
  const nd = currentMap.nodes[i];
  const msg = document.querySelector("#map-msg");
  if (!isUnlocked(i)) {
    msg.textContent = lockText(nd);
    return;
  }
  msg.textContent = "";
  closePop();   // the window of the circle we leave closes
  walking = true;
  const turtle = mapEl.querySelector(".player");
  const dir = i > playerIdx ? 1 : -1;
  while (playerIdx !== i) {
    playerIdx += dir;
    placeTurtle(turtle);
    scrollToTurtle(true);
    await sleep(260);
  }
  mapState.at = nd.key;
  saveMapState();
  walking = false;
  if (openAfter) openPop(i);
}

// A click on a circle walks there. A second click on the circle the turtle stands on shows or hides its window.
// A click on the empty map closes the window.
mapScroll.addEventListener("click", (e) => {
  if (e.target.closest("#node-pop")) return;
  const row = e.target.closest(".map-row");
  if (!row) { closePop(true); return; }   // a click on the background: the turtle gets the focus
  const i = Number(row.dataset.index);
  if (i === playerIdx && isUnlocked(i) && !walking) {
    if (currentMap.nodes[i].type === "grammar") { openGrammar(i); return; }
    popIdx === i ? closePop(true) : openPop(i);
    return;
  }
  walkToNode(i);
});

// Walks one circle back or forward (the window of the new circle opens when one was open).
// Returns false when the key is not an arrow key.
function mapArrow(e) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!step) return false;
  e.preventDefault();
  if (walking) return true;
  const target = playerIdx + step;
  if (target < 0 || target >= currentMap.nodes.length) return true;
  walkToNode(target, popIdx >= 0);
  return true;
}

// Keyboard on the map: arrow keys walk to the previous / next circle,
// Enter or Space opens the window of the turtle's circle, Escape closes it.
mapScroll.addEventListener("keydown", (e) => {
  if (walking) return;
  const inPop = popEl.contains(e.target);
  if (e.key === "Escape" && popIdx >= 0) { e.preventDefault(); closePop(true); return; }
  if (e.key === "Enter" || e.key === " ") {
    if (inPop || e.target !== mapEl) return;   // inside the window the buttons handle Enter themselves
    e.preventDefault();
    openPop(playerIdx);
    return;
  }
  // all four arrow keys walk, also while a window is open (the turtle moves up and down on the map).
  // A long word list in the window is scrolled with the mouse wheel, a swipe, Page Up / Page Down.
  mapArrow(e);
});

// On the Overview the arrow keys move the turtle wherever the focus is (only not in a field you type in,
// not while a window is open and not during the tour).
document.addEventListener("keydown", (e) => {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (!/^Arrow(Up|Down|Left|Right)$/.test(e.key)) return;
  if (document.querySelector("#map-page").hidden || document.querySelector("dialog[open]")) return;
  if (typeof tourRunIndex === "function" && tourRunIndex() !== null) return;
  if (mapScroll.contains(e.target)) return;   // the map handles its own keys
  if (e.target.closest && e.target.closest("input, textarea, select, [contenteditable]")) return;
  mapArrow(e);
});

// The turtle gets the keyboard focus whenever the Overview is shown or a window is closed.
function focusTurtle() {
  if (document.querySelector("#map-page").hidden || document.querySelector("dialog[open]")) return;
  if (typeof tourRunIndex === "function" && tourRunIndex() !== null) return;
  const a = document.activeElement;
  if (a && a !== document.body && a.closest && a.closest("input, textarea, select, [contenteditable]")) return;
  mapEl.focus({ preventScroll: true });
}
document.addEventListener("close", () => setTimeout(focusTurtle, 0), true);   // "close" does not bubble: capture it

// ---- the window of a circle ----
let popIdx = -1;            // circle whose window is open (-1 = none)
let popExpanded = false;    // "+ n more" was clicked: show all words
const POP_LIMIT = 8;        // words shown before "+ n more" (gold, silver and in practice together)

// The words of a circle in groups. Reverse cards are left out (they follow from the silver words).
function popGroups(topic) {
  const flag = (w, name) => !!(progress[w.id] && progress[w.id][name]);
  const list = wordsInTopic(topic).filter((w) => !w.rev);
  return {
    gold: list.filter((w) => flag(w, "gold")),
    silver: list.filter((w) => flag(w, "silver") && !flag(w, "gold")),
    practice: list.filter((w) => boxFrom(w) >= 1 && !flag(w, "silver") && !flag(w, "gold")),
    waiting: list.filter((w) => boxFrom(w) === 0)
  };
}

// Builds the content of the window: title, word groups, buttons.
function renderPop() {
  const nd = currentMap.nodes[popIdx];
  if (!nd) { closePop(); return; }
  const g = popGroups(nd.topic);
  const box1Full = countInBox(1) >= box1Limit();
  popEl.innerHTML = "";

  const title = document.createElement("h4");
  title.textContent = nd.topic;
  popEl.appendChild(title);

  const body = document.createElement("div");
  body.className = "pop-body" + (popExpanded ? " expanded" : "");
  const addGroup = (label, list) => {
    if (!list.length) return;
    const head = document.createElement("div");
    head.className = "pop-head";
    head.textContent = label;
    body.appendChild(head);
    for (const w of list) {
      const line = document.createElement("div");
      line.className = "pop-word";
      const hint = tagText(document.createElement("span"), "hint");
      hint.textContent = w.hint;
      const target = tagText(document.createElement("span"), "target");
      target.textContent = w.target;
      line.append(hint, " → ", target);
      body.appendChild(line);
    }
  };
  // gold, silver and the other words: only the first POP_LIMIT, the rest is behind "+ n more"
  let budget = popExpanded ? Infinity : POP_LIMIT;
  let hidden = 0;
  for (const [label, list] of [["Gold", g.gold], ["Silver", g.silver], ["In practice", g.practice]]) {
    const shown = list.slice(0, budget);
    budget -= shown.length;
    hidden += list.length - shown.length;
    addGroup(label, shown);
  }
  if (hidden > 0) {
    const more = document.createElement("button");
    more.type = "button";
    more.className = "pop-more";
    more.textContent = "+ " + hidden + " more";
    more.addEventListener("click", (e) => {
      e.stopPropagation();   // the button is removed by the redraw: the click must not reach the map as a click outside
      popExpanded = true;
      const main = renderPop();
      placePop();
      if (main) main.focus({ preventScroll: true });
    });
    body.appendChild(more);
  }
  // the words that wait are always shown completely: they are the reason for a green circle
  addGroup("Waiting (Box 0)", g.waiting);
  popEl.appendChild(body);

  // buttons: Close on the left, the main action on the right
  const actions = document.createElement("div");
  actions.className = "pop-actions";
  const close = document.createElement("button");
  close.type = "button";
  close.id = "node-close";
  close.textContent = "Close";
  close.addEventListener("click", () => closePop(true));
  actions.appendChild(close);
  let main = close;
  if (g.waiting.length) {
    if (box1Full) {
      const note = document.createElement("div");
      note.className = "pop-note";
      note.id = "node-msg";
      note.textContent = "You can't add new words while box 1 has " + box1Limit() + " or more words. Practice first.";
      body.appendChild(note);
      const practice = document.createElement("button");
      practice.type = "button";
      practice.id = "node-practice";
      practice.textContent = "Practice";
      practice.addEventListener("click", () => { closePop(); showPage("game"); });
      actions.appendChild(practice);
      main = practice;
    } else {
      const fresh = document.createElement("button");
      fresh.type = "button";
      fresh.id = "node-new";
      fresh.textContent = "New words";
      fresh.addEventListener("click", () => {
        const topic = nd.topic;
        closePop();
        startNewWords(topic);   // after the session you land on the map and see what changed
      });
      actions.appendChild(fresh);
      main = fresh;
    }
  }
  popEl.appendChild(actions);
  return main;
}

// Opens the window of circle i next to the circle. Enter then does the main thing:
// start the new words (green circle) or close the window (violet circle).
function openPop(i) {
  if (currentMap.nodes[i].type === "grammar") { openGrammar(i); return; }   // a blue circle opens its reading window
  popIdx = i;
  popExpanded = false;
  popEl.hidden = false;
  const main = renderPop();
  placePop();
  if (main) main.focus({ preventScroll: true });
}

function closePop(focusMap = false) {
  if (popIdx < 0 && popEl.hidden) { if (focusMap) mapEl.focus({ preventScroll: true }); return; }
  popIdx = -1;
  popExpanded = false;
  popEl.hidden = true;
  mapEl.style.minHeight = "";
  document.body.classList.remove("pop-open");
  if (focusMap) mapEl.focus({ preventScroll: true });
}

// Free space kept at the bottom of the screen on a phone (browser bar, system buttons); same value as --bottom-gap in the css.
function bottomGap() {
  return parseInt(getComputedStyle(document.documentElement).getPropertyValue("--bottom-gap"), 10) || 0;
}

// Puts the window right of the circle (over the name), the circle stays visible.
// On a phone it is a sheet at the bottom; the page is scrolled so the circle stays above it.
function placePop() {
  mapScroll.style.setProperty("--mx", Math.max(0, Math.round((mapScroll.clientWidth - mapEl.offsetWidth) / 2)) + "px");
  const phone = matchMedia("(max-width: 600px)").matches;
  const center = MAP_PAD + popIdx * ROW_H + ROW_H / 2;
  if (phone) {
    popEl.style.top = "";
    document.body.classList.add("pop-open");
    const dot = mapEl.querySelector('.map-row[data-index="' + popIdx + '"] .dot');
    if (dot) {
      const free = window.innerHeight - popEl.offsetHeight - 12 - bottomGap();
      const bottom = dot.getBoundingClientRect().bottom;
      if (bottom > free) window.scrollBy({ top: bottom - free, behavior: "smooth" });
    }
    return;
  }
  document.body.classList.remove("pop-open");
  const h = popEl.offsetHeight;
  let top = Math.max(6, Math.min(center - h / 2, mapBaseHeight - h - 6));
  mapEl.style.minHeight = Math.max(0, top + h + 10) + "px";   // a tall window in a short map: the frame gets room for it
  popEl.style.top = top + "px";
  popEl.style.setProperty("--arrow-y", (center - top) + "px");
  // scroll the frame so the whole window can be seen
  const vTop = mapScroll.scrollTop;
  const vH = mapScroll.clientHeight;
  if (top < vTop) mapScroll.scrollTo({ top: Math.max(0, top - 8), behavior: "smooth" });
  else if (top + h > vTop + vH) mapScroll.scrollTo({ top: top + h - vH + 8, behavior: "smooth" });
}

// ---- size of the map frame and the mini view ----
// The map frame is as high as the screen allows. When the map is longer, it scrolls inside the frame
// and the mini view (one small dot per circle, a frame around what is visible) shows up at its left.
let miniDots = [];
let miniRatio = 0;
function layoutMap() {
  if (document.querySelector("#map-page").hidden) return;
  const docTop = mapScroll.getBoundingClientRect().top + window.scrollY;
  const maxH = Math.max(320, window.innerHeight - docTop - 80);
  mapScroll.style.maxHeight = maxH + "px";
  mapScroll.style.minHeight = maxH + "px";   // the violet frame always fills the screen down to the boxes
  mapScroll.style.setProperty("--mx", Math.max(0, Math.round((mapScroll.clientWidth - mapEl.offsetWidth) / 2)) + "px");   // the road is centered, the windows follow
  const overflow = mapBaseHeight > maxH;
  miniEl.hidden = !overflow;
  if (overflow) buildMini();
}

function buildMini() {
  const nodes = currentMap.nodes;
  const H = mapScroll.clientHeight;
  miniRatio = Math.min(12 / ROW_H, (H - 12) / mapBaseHeight);   // a circle gets 12 px of the strip (less when there are many)
  miniEl.style.height = Math.round(mapBaseHeight * miniRatio + 12) + "px";
  miniEl.innerHTML = "";
  const size = Math.max(3, Math.min(8, ROW_H * miniRatio - 3));
  miniDots = nodes.map((nd, i) => {
    const open = isUnlocked(i);
    const gram = nd.type === "grammar";
    const p = gram ? { total: 0, gold: 0, silver: 0 } : topicProgress(nd.topic);
    const fresh0 = gram ? 0 : wordsInTopic(nd.topic).filter((w) => boxFrom(w) === 0).length;
    const dot = document.createElement("div");
    dot.className = "mini-dot " + (!open ? "locked" : gram ? "grammar" : p.total > 0 && p.gold === p.total ? "gold"
      : p.total > 0 && p.silver === p.total ? "silver" : fresh0 > 0 ? "has-new" : "done");
    dot.style.width = dot.style.height = size + "px";
    dot.style.top = Math.round(6 + (MAP_PAD + i * ROW_H + ROW_H / 2) * miniRatio - size / 2) + "px";
    miniEl.appendChild(dot);
    return dot;
  });
  const frame = document.createElement("div");
  frame.className = "mini-frame";
  miniEl.appendChild(frame);
  updateMiniFrame();
  updateMiniMe();
}

// The frame shows which part of the map is visible.
function updateMiniFrame() {
  const frame = miniEl.querySelector(".mini-frame");
  if (miniEl.hidden || !frame) return;
  frame.style.top = Math.round(6 + mapScroll.scrollTop * miniRatio) + "px";
  frame.style.height = Math.max(8, Math.round(Math.min(mapScroll.clientHeight, mapBaseHeight) * miniRatio)) + "px";
}

// A ring marks the dot of the circle where the turtle stands.
function updateMiniMe() {
  if (miniEl.hidden) return;
  miniDots.forEach((d, i) => d.classList.toggle("me", i === playerIdx));
}

mapScroll.addEventListener("scroll", updateMiniFrame);
window.addEventListener("resize", () => { layoutMap(); if (popIdx >= 0) placePop(); });

// A click or a drag on the mini view moves the map to that place (the turtle stays where it is).
function miniJump(e) {
  const y = e.clientY - miniEl.getBoundingClientRect().top - 6;
  mapScroll.scrollTo({ top: Math.max(0, y / miniRatio - mapScroll.clientHeight / 2), behavior: "auto" });
}
miniEl.addEventListener("pointerdown", (e) => { miniEl.setPointerCapture(e.pointerId); miniJump(e); });
miniEl.addEventListener("pointermove", (e) => { if (e.buttons) miniJump(e); });

// ---- grammar: the reading window of a blue circle ----
// The text is split into pages (a paragraph is never cut). Opening a block marks it as read, which opens the next circle.
const grammarDialog = document.querySelector("#grammar-dialog");
let gramView = null;   // {node, pages: [[paragraph, ...], ...], page}

// Splits the paragraphs into pages of about the same length (shorter pages on a phone).
function grammarPages(text) {
  const budget = matchMedia("(max-width: 600px)").matches ? 420 : 700;   // characters per page
  const pages = [];
  let cur = [];
  let len = 0;
  for (const para of text) {
    if (cur.length && len + para.length > budget) { pages.push(cur); cur = []; len = 0; }
    cur.push(para);
    len += para.length;
  }
  if (cur.length) pages.push(cur);
  return pages;
}

// Writes a paragraph into an element: text in *stars* becomes italic (the language you learn).
function writeGrammarText(el, text) {
  for (const part of text.split(/(\*[^*]+\*)/)) {
    if (!part) continue;
    if (part.length > 2 && part[0] === "*" && part[part.length - 1] === "*") {
      const em = tagText(document.createElement("em"), "target");
      em.textContent = part.slice(1, -1);
      el.appendChild(em);
    } else {
      el.appendChild(document.createTextNode(part));
    }
  }
}

function renderGrammar() {
  const { node, pages, page } = gramView;
  const gTitle = document.querySelector("#grammar-title");
  gTitle.textContent = node.name;
  tagText(gTitle, "hint");   // grammar is written in the language of the hints (right to left for Arabic, Persian ...)
  const counter = document.querySelector("#grammar-page");
  counter.textContent = pages.length > 1 ? "Page " + (page + 1) + " / " + pages.length : "";
  counter.hidden = pages.length <= 1;
  const body = document.querySelector("#grammar-text");
  body.innerHTML = "";
  for (const para of pages[page]) {
    const p = document.createElement("p");
    tagText(p, "hint");
    writeGrammarText(p, para);
    body.appendChild(p);
  }
  body.scrollTop = 0;
  const back = document.querySelector("#grammar-back"), next = document.querySelector("#grammar-next");
  back.hidden = page === 0;
  next.hidden = page >= pages.length - 1;
  (next.hidden ? document.querySelector("#grammar-close") : next).focus();   // Enter goes on, on the last page it closes
}

function openGrammar(i) {
  const node = currentMap.nodes[i];
  closePop();
  if (!mapState.read.includes(node.id)) {
    mapState.read.push(node.id);   // read: the next circle opens when this window is closed
    saveMapState();
  }
  gramView = { node, pages: grammarPages(node.text), page: 0 };
  grammarDialog.showModal();   // open first: the focus can only be set in a window that is open
  renderGrammar();
}

document.querySelector("#grammar-close").addEventListener("click", () => grammarDialog.close());
document.querySelector("#grammar-back").addEventListener("click", () => { gramView.page--; renderGrammar(); });
document.querySelector("#grammar-next").addEventListener("click", () => { gramView.page++; renderGrammar(); });
grammarDialog.addEventListener("close", () => {
  gramView = null;
  if (!document.querySelector("#map-page").hidden) {
    renderMap();   // the next circle may open now
    mapEl.focus({ preventScroll: true });
  }
});

// Two pages: the game (home, practices all learned words) and the map (adds new words).
// The top bar button switches between them: on the game page it says "Overview", on the map page "Practice".
function showPage(name) {
  closePop();
  document.querySelector("#map-page").hidden = name !== "map";
  document.querySelector("#game").hidden = name !== "game";   // the box overview at the side stays visible on both pages
  const button = document.querySelector("#open-map");
  button.textContent = name === "map" ? "Practice" : "Overview";
  button.dataset.mode = name === "map" ? "practice" : "map";   // style.css picks the emoji from this
  if (name === "map") {
    document.querySelector("#map-msg").textContent = "";
    renderMap();
    scrollToTurtle(false);   // a long map shows the part where the turtle is
    mapEl.focus({ preventScroll: true });
  } else if (!pick) {
    newGame();   // words may have been learned on the map
  }
}
document.querySelector("#open-map").addEventListener("click", () => {
  showPage(document.querySelector("#map-page").hidden ? "map" : "game");
});

//---------- silver and gold ----------
// A word that reaches box 8 becomes SILVER and gets a reverse card (hint and answer swapped) in box 1.
// When the reverse card reaches box 8 too, the word becomes GOLD.
// Silver is kept until the word falls back into box 1 (then silver and gold are gone).
// Gold is also lost when the word or its reverse card falls into box 1.
// The flags are stored in the progress entry of the word: progress[id] = {box, silver: true, gold: true}.
// Reverse cards are normal words (they can be edited and deleted) with rev: true and of: id of the original.
// A deleted card is not made again by itself. The word list offers a button for silver words in box 8 (restoreCard).

// The reverse card of a word, or undefined.
function copyOf(w) {
  return words.find((x) => x.rev && x.of === w.id);
}

// Creates the reverse card in box 1. Cards may have the same answer as other words (two words with the same hint).
function makeReverseCard(w) {
  const card = { id: newId(), hint: w.target, target: w.hint, topic: w.topic, rev: true, of: w.id };
  words.push(card);
  progress[card.id] = { box: 1 };
  return card;
}

// Makes a deleted reverse card again (button in the word list). Only for a silver word that is still in box 8.
function restoreCard(w) {
  const p = progress[w.id];
  if (w.rev || copyOf(w) || !p || !p.silver || p.box !== NUM_BOXES) return;
  const card = makeReverseCard(w);
  progress[card.id].box = Math.min(NUM_BOXES, Math.max(1, p.cardBox || 1));   // back to the box it was in
  saveWords();
  saveProgress();
  syncMedals();   // a card that comes back in box 8 makes the word gold again
  updateView();
  renderList();
}

// Checks all words for medal changes. Safe to call at any time: it only acts on changes.
// While the page starts (mapReady is false) it works silently, so old words in box 8 get their medals without bubbles.
function syncMedals() {
  const news = [];
  let progressChanged = false, wordsChanged = false;

  // reverse cards whose original is gone are removed (with their progress)
  const before = words.length;
  const gone = words.filter((w) => w.rev && !words.some((o) => !o.rev && o.id === w.of));
  if (gone.length) {
    gone.forEach((w) => { delete progress[w.id]; });
    words = words.filter((w) => !gone.includes(w));
    progressChanged = true;
  }
  if (words.length !== before) wordsChanged = true;

  for (const w of words) {
    if (w.rev) continue;
    const p = progress[w.id];
    if (!p) continue;   // box 0

    // back in box 1: all medals are lost
    if (p.box <= 1) {
      if (p.silver || p.gold || p.cardBox) { delete p.silver; delete p.gold; delete p.cardBox; progressChanged = true; }
      continue;
    }
    if (p.box === NUM_BOXES && !p.silver) {
      p.silver = true;
      progressChanged = true;
      news.push({ type: "silver", w });
      // the reverse card is made once, at the moment the word becomes silver
      if (!copyOf(w)) { makeReverseCard(w); wordsChanged = true; }
    }
    if (!p.silver) continue;

    // a deleted card is NOT made again by itself (the word list has a button for that)
    const card = copyOf(w);
    if (!card) continue;
    if (card.topic !== w.topic) { card.topic = w.topic; wordsChanged = true; }   // the card follows its word's topic

    const cardBox = boxFrom(card);
    if (p.cardBox !== cardBox) { p.cardBox = cardBox; progressChanged = true; }   // remembered for "Restore card"
    if (cardBox === NUM_BOXES && !p.gold) {
      p.gold = true;
      progressChanged = true;
      news.push({ type: "gold", w });
    } else if (p.gold && cardBox <= 1) {
      delete p.gold;   // the reverse card fell into box 1
      progressChanged = true;
    }
  }

  if (progressChanged) saveProgress();
  if (wordsChanged) saveWords();

  if (!mapReady) {
    if (hallUnlocked()) unlockHall();   // old silver words: no event, the button is simply there
    return;
  }
  // the first silver word: the Hall of Brain is unlocked (the button is in "Show all words")
  const firstSilver = news.some((n) => n.type === "silver") && !hallFlag();
  if (news.some((n) => n.type === "silver")) unlockHall();
  for (const n of news) {
    const q = '"' + n.w.target + '"';
    if (n.type === "silver" || n.type === "gold") {
      const tp = topicProgress(n.w.topic);
      const silverNow = n.type === "silver" ? 1 : 0, goldNow = n.type === "gold" ? 1 : 0;
      let text;
      if (n.type === "gold") text = "\u{1F947} " + q + " is now gold! You know it in both directions.";
      else text = "\u{1F948} " + q + " is now silver!" + (copyOf(n.w)
        ? ' A reverse card ("' + n.w.target + '" \u2192 "' + n.w.hint + '") was added to box 1.' : "");
      peekQueue.push({
        kind: n.type, topic: n.w.topic, text,
        before: { silver: tp.silver - silverNow, gold: tp.gold - goldNow }
      });
    } else if (n.type === "card") {
      toast('\u{1F948} The reverse card for ' + q + ' was added to box 1.');
    }
  }
  if (firstSilver) peekQueue.push({ kind: "hall" });   // after the silver window: the new button, shown as a picture
  flushToasts();   // show the peek windows (or the bubbles) now, if no window is open
}

//---------- event bubbles ----------
// A small bubble at the top right tells about events, like in Super Mario World when a path opens:
// - a new circle on the map opened (all words of the topic above are in box 1 or higher)
// - new words can be added again (box 1 dropped below box1Limit())
// Bubbles wait while a window is open and appear when it closes.
let mapReady = false;        // false while the page starts, so nothing is announced on load
let wasBox1Full = null;      // was box 1 full at the last check? (null = not checked yet)
const toastQueue = [];

// ms = how long the bubble stays (default 4 seconds)
function toast(text, ms = 4000) {
  toastQueue.push({ text, ms });
  flushToasts();
}

// Runs a moment later (setTimeout 0), so a result window that opens right after the event is already there
// and the bubble / peek window waits for it.
function flushToasts() {
  setTimeout(doFlushToasts, 0);
}
let focusMapWanted = false;   // true after "Add Vocabulary": the map (the turtle) gets the keyboard focus, so Enter opens its circle
function doFlushToasts() {
  if (document.querySelector("dialog[open]")) return;   // shown later, when the window closes
  if (peekQueue.length) { showNextPeek(); return; }     // peek windows come first, bubbles wait until they are closed
  if (focusMapWanted) {
    focusMapWanted = false;
    if (!document.querySelector("#map-page").hidden) mapEl.focus({ preventScroll: true });
  }
  const box = document.querySelector("#toast");
  while (toastQueue.length) {
    const { text, ms } = toastQueue.shift();
    const item = document.createElement("div");
    item.className = "toast-item";
    item.textContent = text;
    const remove = () => { item.classList.add("out"); setTimeout(() => item.remove(), 450); };
    item.addEventListener("click", remove);
    setTimeout(remove, ms);
    box.appendChild(item);
  }
}

// ---- peek window (like the path opening in Super Mario World) ----
// Shows the circle as it was, then the change: a locked circle opens, or the silver / gold fill grows.
// Events wait in peekQueue while another window is open.
const peekQueue = [];
let skipUnlockPeek = new Set();   // subjects (lower case) that were just created: no "path opened" window for them
const peekDialog = document.querySelector("#peek-dialog");
let peekTimers = [];

// Builds one circle row for the peek window. state: "locked" | "has-new" | "done".
function peekRow(top, state, number, topic, subLines, gold, silver) {
  const row = document.createElement("div");
  row.className = "map-row " + state;
  row.style.top = top + "px";
  const dot = document.createElement("div");
  dot.className = "dot";
  dot.textContent = state === "locked" ? "\u{1F512}" : String(number);   // number: the text of the circle (a number or the book sign)
  dot.style.setProperty("--g", gold + "%");
  dot.style.setProperty("--s", silver + "%");
  const name = document.createElement("div");
  name.className = "map-name";
  name.textContent = topic;
  for (const line of subLines) {
    const sub = document.createElement("span");
    sub.textContent = line;
    name.appendChild(sub);
  }
  row.append(dot, name);
  return row;
}

// A circle row exactly as the map draws it (state, number, lines, silver and gold fill) for node number i.
function peekMapRow(top, i) {
  const look = nodeLook(i);
  return peekRow(top, look.state, look.dot, look.name, look.lines, look.gold, look.silver);
}

// The sub lines of a topic circle: progress, and silver / gold when there are some.
function topicLines(topic, silver, gold) {
  const p = topicProgress(topic);
  const lines = [p.learned + " / " + p.total + " in practice"];
  if (silver > 0) lines.push(silver + " silver" + (gold > 0 ? " \u00B7 " + gold + " gold" : ""));
  return lines;
}

function showNextPeek() {
  const ev = peekQueue.shift();
  if (!ev) return;
  closePop();
  peekTimers.forEach(clearTimeout);
  peekTimers = [];
  const later = (ms, fn) => peekTimers.push(setTimeout(fn, ms));

  const stage = document.querySelector("#peek-stage");
  stage.innerHTML = "";
  stage.style.display = "";
  if (ev.kind === "hall") {
    // the new button as it looks in "Show all words": it pops in under the title of that window
    document.querySelector("#peek-title").textContent = "Hall of Brain!";
    document.querySelector("#peek-text").classList.remove("plain");
    stage.style.height = "120px";
    stage.style.display = "flex";
    stage.style.flexDirection = "column";
    stage.style.alignItems = "center";
    stage.style.justifyContent = "center";
    const title = document.createElement("div");
    title.className = "hall-demo-title";
    title.textContent = "All words";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.tabIndex = -1;
    btn.className = "hall-demo-btn pop";
    btn.textContent = "Hall of Brain";
    stage.append(title, btn);
    document.querySelector("#peek-text").textContent =
      'Hall of Brain unlocked! Find it under "Show all words". All your silver and gold words are collected there.';
    peekDialog.showModal();
    document.querySelector("#peek-ok").focus();
    return;
  }
  document.querySelector("#peek-text").classList.toggle("plain", ev.kind === "newcircle");   // normal weight, only the name is bold
  const nodes = currentMap.nodes;
  const i = nodes.findIndex((n) => n.key === (ev.key || ev.topic.toLowerCase()));
  if (i < 0) { showNextPeek(); return; }   // the circle is gone: next event
  const isGrammar = nodes[i].type === "grammar";
  const p = isGrammar ? { learned: 0, total: 0 } : topicProgress(ev.topic);
  const fresh = !isGrammar && wordsInTopic(ev.topic).some((w) => boxFrom(w) === 0);
  const state = fresh ? "has-new" : "done";

  if (ev.kind === "unlock") {
    // the circle above, a dotted road growing down to the new circle, which is locked first and then opens
    document.querySelector("#peek-title").textContent = "New path!";
    stage.style.height = (ROW_H * 2) + "px";
    const line = document.createElement("div");
    line.className = "map-line peek-line";
    line.style.top = (ROW_H / 2) + "px";
    line.style.height = ROW_H + "px";
    stage.appendChild(line);
    stage.appendChild(peekMapRow(0, i - 1));
    const row = peekRow(ROW_H, "locked", "", ev.topic, ["locked"], 0, 0);
    stage.appendChild(row);
    const dot = row.querySelector(".dot");
    later(1100, () => dot.classList.add("shake"));
    later(1800, () => {
      dot.classList.remove("shake");
      const look = nodeLook(i, true);
      row.className = "map-row " + look.state;
      dot.textContent = look.dot;
      dot.classList.add("pop");
      row.querySelector(".map-name span").textContent = look.lines[0];
    });
    document.querySelector("#peek-text").textContent = 'New circle opened: "' + ev.topic + '"!';
  } else if (ev.kind === "newcircle") {
    // the road goes on from the last circle and a new circle appears at its end.
    // Both circles look like on the map: locked (red), new words waiting (green) or nothing new (violet)
    document.querySelector("#peek-title").textContent = "New circle!";
    const rows = i > 0 ? 2 : 1;
    stage.style.height = (ROW_H * rows) + "px";
    if (i > 0) {
      const line = document.createElement("div");
      line.className = "map-line peek-line";
      line.style.top = (ROW_H / 2) + "px";
      line.style.height = ROW_H + "px";
      stage.appendChild(line);
      stage.appendChild(peekMapRow(0, i - 1));
    }
    const row = peekMapRow(ROW_H * (rows - 1), i);
    row.style.opacity = "0";
    row.style.transition = "opacity .5s";
    stage.appendChild(row);
    // the road needs about 1.2 s to grow; then the circle appears
    later(i > 0 ? 1300 : 300, () => {
      row.style.opacity = "1";
      row.querySelector(".dot").classList.add("pop");
    });
    // only the name is bold
    const text = document.querySelector("#peek-text");
    text.textContent = "New circle: ";
    const strong = document.createElement("strong");
    strong.textContent = ev.topic;
    text.append(strong, "!" + (isUnlocked(i) ? "" : " It opens when all words of the circle above are learned."));
  } else {
    // one circle: the fill goes from the old amount to the new one
    document.querySelector("#peek-title").textContent = ev.kind === "gold" ? "Gold!" : "Silver!";
    stage.style.height = ROW_H + "px";
    const total = Math.max(1, p.total);
    const pct = (n) => (n / total * 100);
    const row = peekRow(0, state, String(nodes[i].number), ev.topic, topicLines(ev.topic, ev.before.silver, ev.before.gold), pct(ev.before.gold), pct(ev.before.silver));
    stage.appendChild(row);
    const dot = row.querySelector(".dot");
    later(700, () => {
      dot.style.setProperty("--g", pct(p.gold) + "%");
      dot.style.setProperty("--s", pct(p.silver) + "%");
      dot.classList.add("pop");
      const subs = row.querySelectorAll(".map-name span");
      subs[0].textContent = p.learned + " / " + p.total + " in practice";
      if (subs[1]) subs[1].textContent = topicLines(ev.topic, p.silver, p.gold)[1];
      else row.querySelector(".map-name").appendChild(Object.assign(document.createElement("span"), { textContent: topicLines(ev.topic, p.silver, p.gold)[1] }));
    });
    document.querySelector("#peek-text").textContent = ev.text;
  }
  peekDialog.showModal();
  document.querySelector("#peek-ok").focus();
}

document.querySelector("#peek-ok").addEventListener("click", () => peekDialog.close());
peekDialog.addEventListener("close", () => { peekTimers.forEach(clearTimeout); peekTimers = []; });
// "close" does not bubble, so listen in the capture phase to see every window closing
document.addEventListener("close", flushToasts, true);

// Called from updateView: tells when box 1 has room again.
function checkBox1Room() {
  const full = countInBox(1) >= box1Limit();
  if (mapReady && wasBox1Full && !full && countInBox(0) > 0) {
    toast("\u{1F513} New words unlocked: box 1 has room again!");
  }
  wasBox1Full = full;
}

//---------- on-screen keyboard ----------
// A clickable keyboard under the answer field. It follows the language of the answer of the current word.
// Layouts are data (KB_LAYOUTS): rows of keys separated by spaces; "n" = normal layer, "s" = shift layer.
// Without "s" the shift layer is the upper case of the normal one (language aware: Turkish i -> İ).
// Keys type real characters. Vietnamese tone keys are combining marks: they join the letter before them (Unicode NFC).

const KB_STORAGE = "wocable-keyboard";
const KB_DIGITS = { n: "1 2 3 4 5 6 7 8 9 0 - '", s: "! @ # $ % ^ & * ( ) _ \"" };

// Latin QWERTY layout plus a row of extra letters of the language
function latinLayout(extra) {
  const rows = [KB_DIGITS, { n: "q w e r t y u i o p" }, { n: "a s d f g h j k l" }, { n: "z x c v b n m , . ? /" }];
  // "|" in the extra letters starts a new row
  if (extra) for (const part of extra.split("|")) rows.push({ n: part.trim() });
  return { rows };
}

// extra letters of Latin script languages (QWERTY plus this row)
const KB_EXTRA = {
  af: "ê è é ë ï ô ö û", az: "ə ç ğ ı ö ş ü", ca: "à é è í ï ò ó ú ü ç", cs: "á č ď é ě í ň ó ř š ť ú ů ý ž",
  cy: "â ê î ô û ŵ ŷ", da: "æ ø å", es: "á é í ó ú ü ñ ¿ ¡", et: "ä ö õ ü š ž", eu: "ñ ç", fi: "å ä ö",
  fr: "é è ê ë à â ç î ï ô | ù û ü œ æ ÿ ä ö · –", ku: "ê î û ç ş –", mnk: "ŋ ñ", ga: "á é í ó ú", gl: "á é í ó ú ü ñ", hr: "č ć đ š ž", hu: "á é í ó ö ő ú ü ű",
  is: "á é í ó ú ý þ æ ö ð", it: "à è é ì í ò ó ù ú", lt: "ą č ę ė į š ų ū ž", lv: "ā č ē ģ ī ķ ļ ņ š ū ž",
  mt: "ċ ġ ħ ż", nl: "é è ë ï ó ö ü", no: "æ ø å", pl: "ą ć ę ł ń ó ś ź ż", pt: "á à â ã ç é ê í ó ô õ ú",
  ro: "ă â î ș ț", sk: "á ä č ď é í ĺ ľ ň ó ô ŕ š ť ú ý ž", sl: "č š ž", sv: "å ä ö", tk: "ä ç ž ň ö ş ü ý",
  bs: "č ć đ š ž", en: "", id: "", ms: "", tl: "", sw: "", so: "", zu: ""
};

// emojis for the emoji panel
const KB_EMOJI = [
  ["Faces", "😀 😃 😄 😁 😆 😅 😂 🙂 😉 😊 😍 😘 😋 😎 🤔 😐 😴 😭 😡 😱 🤒 🥳"],
  ["Animals", "🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🐔 🐧 🐦 🦆 🦉 🐴 🦄 🐝 🐛 🦋 🐌 🐞 🐜 🐢 🐍 🐙 🦀 🐠 🐟 🐬 🐳 🦈 🐘 🦒 🦓 🐑 🐐 🐇"],
  ["Nature", "🌳 🌲 🌴 🌵 🌸 🌹 🌻 🌷 🍀 🍁 🌍 🌙 ☀️ ⭐ ☁️ 🌧️ ⛄ 🔥 💧 🌈"],
  ["Food", "🍎 🍌 🍇 🍓 🍊 🍋 🍉 🍒 🍑 🍍 🥝 🍅 🥕 🌽 🥔 🍞 🧀 🥚 🍖 🍗 🍕 🍔 🍟 🍝 🍚 🍰 🍫 🍦 🍪 ☕ 🍺 🥛"],
  ["People", "👁️ 👂 👃 👄 👅 🖐️ 👍 👋 🦶 🧠 ❤️ 👶 👦 👧 👨 👩 👴 👵"],
  ["Things", "🏠 🏫 🏥 🚗 🚌 🚲 ✈️ 🚂 ⛵ 📱 💻 📖 ✏️ 🔑 🎁 ⚽ 🎵 🎸 👕 👟 👓 ⌚ 💡 🕒"]
];

const KB_LAYOUTS = {
  de: { rows: [{ n: "1 2 3 4 5 6 7 8 9 0 - '", s: "! \" § $ % & / ( ) = _ ?" }, { n: "q w e r t z u i o p ü" }, { n: "a s d f g h j k l ö ä" }, { n: "y x c v b n m ß , ." }] },
  tr: { rows: [KB_DIGITS, { n: "q w e r t y u ı o p ğ ü" }, { n: "a s d f g h j k l ş i" }, { n: "z x c v b n m ö ç ." }] },
  vi: { rows: [KB_DIGITS, { n: "q w e r t y u i o p" }, { n: "a s d f g h j k l" }, { n: "z x c v b n m , ." },
    { n: "ă â ê ô ơ ư đ" }, { n: "́ ̀ ̉ ̃ ̣" }] },   // last row: tone marks (acute, grave, hook, tilde, dot below)
  ar: { rows: [
    { n: "ذ 1 2 3 4 5 6 7 8 9 0 - =", s: "ّ ! @ # $ % ^ & * ) ( _ +" },
    { n: "ض ص ث ق ف غ ع ه خ ح ج د", s: "َ ً ُ ٌ لإ إ ‘ ÷ × ؛ < >" },
    { n: "ش س ي ب ل ا ت ن م ك ط", s: "ِ ٍ ] [ لأ أ ـ ، / : \"" },
    { n: "ئ ء ؤ ر لا ى ة و ز ظ", s: "~ ْ } { لآ آ ’ , . ؟" },
    { n: "– / ."}] }
};
// Russian (the usual ЙЦУКЕН layout)
KB_LAYOUTS.ru = { rows: [
  { n: "ё 1 2 3 4 5 6 7 8 9 0 - =", s: "Ё ! \" № ; % : ? * ( ) _ +" },
  { n: "й ц у к е н г ш щ з х ъ" },
  { n: "ф ы в а п р о л д ж э" },
  { n: "я ч с м и т ь б ю . /", s: "Я Ч С М И Т Ь Б Ю , /" },
  { n: "– ' ;" }] };
// Persian: the first letters are in the places of the usual Persian keyboard. The key ZWNJ is the half space (zero-width non-joiner)
KB_LAYOUTS.fa = { rows: [
  { n: "1 2 3 4 5 6 7 8 9 0 - =", s: "! ٬ ٫ ﷼ ٪ × ، * ( ) ـ +" },
  { n: "ض ص ث ق ف غ ع ه خ ح ج چ", s: "ْ ٌ ٍ ً ُ ِ َ ّ ] [ } {" },
  { n: "ش س ی ب ل ا ت ن م ک گ", s: "ؤ ئ ي إ أ آ ة » « ؛ :" },
  { n: "ظ ط ز ژ ر ذ د پ و ." },
  { n: "\u200c ، ؟ / ء – ' ( )" }] };
for (const code of Object.keys(KB_EXTRA)) {
  if (!KB_LAYOUTS[code]) KB_LAYOUTS[code] = latinLayout(KB_EXTRA[code]);
}

// the keys of one row in one layer
function kbRowKeys(row, shift, lang) {
  const normal = row.n.split(" ");
  if (!shift) return normal;
  if (row.s) return row.s.split(" ");
  return normal.map((k) => {
    let up = k;
    try { up = k.toLocaleUpperCase(lang === "other" ? undefined : lang); } catch (err) { up = k.toUpperCase(); }
    return Array.from(up).length === Array.from(k).length ? up : k;   // ß would become SS: keep it
  });
}

// the keyboard is on by default only where a mouse is the usual input (not on phones)
let kbVisible = (() => {
  try {
    const saved = localStorage.getItem(KB_STORAGE);
    if (saved === "on" || saved === "off") return saved === "on";
  } catch (err) { /* no storage: use the default */ }
  return matchMedia("(hover: hover) and (pointer: fine)").matches && innerWidth >= 700;
})();
const keyboards = [];

// Puts text at the cursor of the input. Marks are joined to the letter before them (NFC).
function kbInsert(input, text) {
  if (input.disabled) return;
  const start = input.selectionStart == null ? input.value.length : input.selectionStart;
  const end = input.selectionEnd == null ? start : input.selectionEnd;
  const before = norm(input.value.slice(0, start) + text);
  input.value = before + input.value.slice(end);
  input.setSelectionRange(before.length, before.length);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

// Deletes the selection, or the letter before the cursor
function kbBackspace(input) {
  if (input.disabled) return;
  const start = input.selectionStart == null ? input.value.length : input.selectionStart;
  const end = input.selectionEnd == null ? start : input.selectionEnd;
  let before = input.value.slice(0, start);
  if (start === end) before = letters(before).slice(0, -1).join("");
  input.value = before + input.value.slice(end);
  input.setSelectionRange(before.length, before.length);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

// Creates a keyboard. It types into the input that was focused last (see kb.bind).
// getSide() tells which language to use for the first input ("hint" or "target" side).
// Returns { el, toggle, refresh, bind }: put "toggle" (button) and "el" (the keyboard) into the page.
function createKeyboard(input, getSide) {
  const el = document.createElement("div");
  el.className = "osk";
  el.dir = "ltr";   // a keyboard is laid out like the real one, whatever the writing direction is
  const keysBox = document.createElement("div");
  const note = document.createElement("p");
  note.className = "osk-note";
  el.append(keysBox, note);

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "osk-toggle";
  toggle.textContent = "⌨ Keyboard";
  toggle.title = "Show or hide the on-screen keyboard";

  let current = null, sideFn = null;     // the input that gets the typed characters, and its language side
  let lang = null, kind = "", keys = [], noteTimer = 0, revertTimer = 0;
  let emojiMode = false;   // true: the keys are emojis
  // baseShift is what the user chose with the shift key; shift is what is shown right now
  // (it can differ for a moment, when a typed capital letter is lit up)
  let baseShift = false, shift = false;

  function show() {
    const allowed = !kb.condition || kb.condition();
    toggle.hidden = !allowed;
    el.hidden = !allowed || !lang || !kbVisible;   // languages without a layout still get the emoji panel
    toggle.setAttribute("aria-pressed", String(kbVisible));
  }

  // builds the keys of the current language and layer
  function build() {
    keysBox.innerHTML = "";
    keys = [];
    if (!lang) return;
    const layout = KB_LAYOUTS[lang] || { rows: [] };
    const addKey = (parent, label, cls, onClick, ch) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "osk-key " + (cls || "");
      b.textContent = label;
      b.addEventListener("mousedown", (e) => e.preventDefault());   // the field keeps the focus
      b.addEventListener("click", () => { if (current) { onClick(); current.focus(); if (kind === "textarea") setTimeout(() => kb.refresh(), 0); } });
      parent.appendChild(b);
      if (ch) keys.push({ ch, b });
      return b;
    };
    if (emojiMode) {
      const panel = document.createElement("div");
      panel.className = "osk-emoji";
      for (const [title, list] of KB_EMOJI) {
        const t = document.createElement("div");
        t.className = "osk-emoji-title";
        t.textContent = title;
        const grid = document.createElement("div");
        grid.className = "osk-emoji-grid";
        for (const e of list.split(" ")) addKey(grid, e, "osk-emoji-key", () => kbInsert(current, e));
        panel.append(t, grid);
      }
      keysBox.appendChild(panel);
    }
    for (const row of emojiMode ? [] : layout.rows) {
      const r = document.createElement("div");
      r.className = "osk-row";
      for (const k of kbRowKeys(row, shift, lang)) {
        const label = k === "\u200c" ? "½" : /\p{M}/u.test(k) ? "◌" + k : k;   // a mark alone is shown on a dotted circle
        const b = addKey(r, label, "", () => kbInsert(current, k), k);
        if (k === "\u200c") b.title = "Half space (zero-width non-joiner)";
        b.lang = lang === "other" ? "" : lang;
      }
      keysBox.appendChild(r);
    }
    const last = document.createElement("div");
    last.className = "osk-row";
    if (!emojiMode && layout.rows.length) {
      const sh = addKey(last, "⇧", "osk-wide" + (baseShift ? " on" : ""), () => { baseShift = !baseShift; shift = baseShift; build(); });
      sh.title = "Shift";
    }
    const em = addKey(last, emojiMode ? "ABC" : "😀", "osk-wide" + (emojiMode ? " on" : ""), () => { emojiMode = !emojiMode; build(); });
    em.title = emojiMode ? "Back to the letters" : "Emojis";
    addKey(last, "space", "osk-space", () => kbInsert(current, " "));
    const bs = addKey(last, "⌫", "osk-wide", () => kbBackspace(current));
    bs.title = "Backspace";
    // in a text area (Add Vocabulary) the separator and a new line are needed too
    if (kind === "textarea") {
      addKey(last, ";", "osk-wide", () => kbInsert(current, ";"));
      addKey(last, "⏎", "osk-wide", () => kbInsert(current, "\n")).title = "New line";
    }
    keysBox.appendChild(last);
  }

  // shows the normal layer again after a typed capital letter was lit up
  function armRevert() {
    clearTimeout(revertTimer);
    if (shift === baseShift) return;
    const forLang = lang;
    revertTimer = setTimeout(() => { if (lang === forLang) { shift = baseShift; build(); } }, 450);
  }

  // lights up the key of a typed character (the character counts, not the physical key)
  function flash(ch) {
    let hit = keys.find((k) => k.ch === ch);
    if (!hit) {
      // maybe it is on the other layer: show that layer for a moment
      const layout = lang && KB_LAYOUTS[lang];
      const other = !emojiMode && layout && layout.rows.some((r) => kbRowKeys(r, !shift, lang).includes(ch));
      if (other) {
        shift = !shift;
        build();
        hit = keys.find((k) => k.ch === ch);
      }
    }
    armRevert();
    if (hit) {
      hit.b.classList.add("hit");
      setTimeout(() => hit.b.classList.remove("hit"), 300);
      return;
    }
    // a letter that this keyboard does not have: tell it (typing still works)
    if (lang && KB_LAYOUTS[lang] && /\p{L}/u.test(ch)) {
      note.textContent = "“" + ch + "” is not on this keyboard";
      clearTimeout(noteTimer);
      noteTimer = setTimeout(() => { note.textContent = ""; }, 2500);
    }
  }

  toggle.addEventListener("click", () => {
    kbVisible = !kbVisible;
    try { localStorage.setItem(KB_STORAGE, kbVisible ? "on" : "off"); } catch (err) { /* ignore */ }
    refreshKeyboards();
  });

  const kb = {
    el, toggle,
    condition: null,   // optional: returns false while the keyboard has to stay away (e.g. no edit mode)
    // reads the language again (new word, new settings, cursor in another column)
    refresh() {
      const code = current && sideFn ? langOf(sideFn()) : null;
      const newKind = current && current.tagName === "TEXTAREA" ? "textarea" : "input";
      if (code !== lang || newKind !== kind) {
        lang = code;
        kind = newKind;
        baseShift = shift = false;
        emojiMode = false;
        clearTimeout(revertTimer);
        build();
      }
      note.textContent = "";
      show();
    },
    // connects an input or text area: it gets the keyboard when it has the focus
    bind(field, fn) {
      const activate = () => { current = field; sideFn = fn; kb.refresh(); };
      field.addEventListener("focus", activate);
      field.addEventListener("input", (e) => {
        if (current === field && e.inputType === "insertText" && e.data) flash(Array.from(norm(e.data)).pop());
      });
      if (field.tagName === "TEXTAREA") {
        // the language can change when the cursor moves from the hint to the answer of a line
        for (const type of ["keyup", "click"]) field.addEventListener(type, () => { if (current === field) kb.refresh(); });
      }
      if (document.activeElement === field) activate();
    }
  };
  keyboards.push(kb);
  if (input) kb.bind(input, getSide);
  kb.refresh();
  return kb;
}

function refreshKeyboards() {
  for (let i = keyboards.length - 1; i >= 0; i--) {
    if (!keyboards[i].el.isConnected) keyboards.splice(i, 1);   // windows that were closed
    else keyboards[i].refresh();
  }
}

// keyboard of the game: the language follows the answer of the current word (reverse cards swap the languages)
gameKeyboard = createKeyboard(document.querySelector("#guess"), () => (pick ? sideOf(pick, "target") : "target"));
document.querySelector("#go").after(gameKeyboard.toggle);
document.querySelector("#go").parentElement.after(gameKeyboard.el);
gameKeyboard.refresh();

// keyboard of "Add Vocabulary": before a separator (; or Tab) in a line the hint language is used, after it the answer language
const vocabText = document.querySelector("#vocab-text");
const vocabKeyboard = createKeyboard(null, null);
vocabKeyboard.bind(vocabText, () => {
  const before = vocabText.value.slice(0, vocabText.selectionStart);
  const line = before.slice(before.lastIndexOf("\n") + 1);
  return /[\t;\u061B\uFF1B]/.test(line) ? "target" : "hint";
});
// the keyboard button sits between Cancel and Add, right under the field; the keyboard opens below that row
document.querySelector("#vocab-save").before(vocabKeyboard.toggle);
document.querySelector("#vocab-msg").after(vocabKeyboard.el);

// keyboard of the word list: only while editing; the fields of the table are connected when the table is built
const listKeyboard = createKeyboard(null, null);
listKeyboard.condition = () => listMode === "edit";
const listScroll = document.querySelector(".list-scroll");
listScroll.after(listKeyboard.toggle);
listKeyboard.toggle.after(listKeyboard.el);
listKeyboard.refresh();

//---------- settings window ----------
// Language and writing direction of the hints and of the answers. One word list has one pair of languages.
// Right now the language sets the direction (and the lang attribute); the keyboard follows later.

const settingsDialog = document.querySelector("#settings-dialog");

// Marks the fixed parts of the page (the answer field) with the language and direction of the answers.
// The words themselves are marked when they are shown.
function applyLanguageToPage() {
  tagText(document.querySelector("#guess"), "target");
  refreshKeyboards();
  // the text area for pasted words has no fixed language: every line shows its own direction
  document.querySelector("#vocab-text").dir = "auto";
}

// Fills the language and direction drop-downs once.
function buildSettingsFields() {
  for (const side of ["hint", "target"]) {
    const lang = document.querySelector("#set-" + side + "-lang");
    for (const code of Object.keys(LANGUAGES)) {
      const option = document.createElement("option");
      option.value = code;
      option.textContent = LANGUAGES[code].name;
      lang.appendChild(option);
    }
    const dir = document.querySelector("#set-" + side + "-dir");
    for (const [value, label] of [["auto", "Automatic (by language)"], ["ltr", "Left to right"], ["rtl", "Right to left"]]) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      dir.appendChild(option);
    }
  }
}
buildSettingsFields();

// tells for which of the chosen languages an on-screen keyboard exists
function updateKeyboardNote() {
  const has = (side) => !!KB_LAYOUTS[document.querySelector("#set-" + side + "-lang").value];
  const word = (side) => (has(side) ? "available" : "emoji only (use the keyboard of your device for letters)");
  document.querySelector("#set-kb-note").textContent =
    "On-screen keyboard: hint language " + word("hint") + ", answer language " + word("target") + ".";
}
for (const side of ["hint", "target"]) document.querySelector("#set-" + side + "-lang").addEventListener("change", updateKeyboardNote);

// the two tabs of the settings window: "Language" and "Import / Export"
function showSettingsTab(name) {
  for (const t of ["lang", "backup"]) {
    const on = t === name;
    document.querySelector("#set-tab-" + t).setAttribute("aria-selected", String(on));
    document.querySelector("#set-panel-" + t).hidden = !on;
  }
}
for (const t of ["lang", "backup"]) document.querySelector("#set-tab-" + t).addEventListener("click", () => showSettingsTab(t));

document.querySelector("#open-settings").addEventListener("click", () => {
  showSettingsTab("lang");
  document.querySelector("#set-auto-backup").checked = settings.autoBackup;
  for (const side of ["hint", "target"]) {
    document.querySelector("#set-" + side + "-lang").value = settings[side + "Lang"];
    document.querySelector("#set-" + side + "-dir").value = settings[side + "Dir"];
  }
  updateKeyboardNote();
  settingsDialog.showModal();
  // the first drop-down would open by itself on a phone: the focus goes to the title instead
  const settingsTitle = settingsDialog.querySelector("h3");
  settingsTitle.tabIndex = -1;
  settingsTitle.focus();
});
document.querySelector("#settings-cancel").addEventListener("click", () => settingsDialog.close());
document.querySelector("#settings-save").addEventListener("click", () => {
  settings = sanitizeSettings({
    hintLang: document.querySelector("#set-hint-lang").value,
    hintDir: document.querySelector("#set-hint-dir").value,
    targetLang: document.querySelector("#set-target-lang").value,
    targetDir: document.querySelector("#set-target-dir").value,
    autoBackup: document.querySelector("#set-auto-backup").checked
  });
  saveSettings();
  applyLanguageToPage();
  settingsDialog.close();
  if (!document.querySelector("#game").hidden) newGame();   // show the current word with the new settings
});

//---------- guided tour ----------
// The tour runs in a practice space (see the top of this file): the page is dimmed, one element is lit up and a bubble explains it.
// Many steps wait until you really click the lit-up button. Everything else is blocked while a step waits.
// Dialogs are in the "top layer", so the bubble moves into the open dialog of the step.
const $t = (sel) => document.querySelector(sel);

// example words for the tour: the same 10 things in a few languages (5 per subject)
const TOUR_WORDS = {
  en: ["dog", "cat", "bird", "fish", "horse", "bread", "water", "milk", "apple", "rice"],
  de: ["Hund", "Katze", "Vogel", "Fisch", "Pferd", "Brot", "Wasser", "Milch", "Apfel", "Reis"],
  es: ["perro", "gato", "ave", "pez", "caballo", "pan", "agua", "leche", "manzana", "arroz"],
  fr: ["chien", "chat", "oiseau", "poisson", "cheval", "pain", "eau", "lait", "pomme", "riz"],
  it: ["cane", "gatto", "uccello", "pesce", "cavallo", "pane", "acqua", "latte", "mela", "riso"]
};
const TOUR_SUBJECTS = ["Animals", "Food"];
// examples exist only when both languages are in the table
function tourHasExamples() {
  const h = settings.hintLang, t = settings.targetLang;
  return !!(TOUR_WORDS[h] && TOUR_WORDS[t] && h !== t);
}
// fills the Add Vocabulary window with example words (set 0 = animals, set 1 = food)
function tourInsertExamples(set) {
  const h = settings.hintLang, t = settings.targetLang;
  const lines = [];
  for (let i = set * 5; i < set * 5 + 5; i++) lines.push(TOUR_WORDS[h][i] + " ; " + TOUR_WORDS[t][i]);
  const topic = $t("#vocab-topic"), text = $t("#vocab-text");
  topic.value = TOUR_SUBJECTS[set];
  text.value = lines.join("\n");
  topic.dispatchEvent(new Event("input", { bubbles: true }));
  text.dispatchEvent(new Event("input", { bubbles: true }));
  $t("#vocab-save").focus();
}
// a step ends when a dialog was opened (and later closed)
function dialogOpened(sel) { return () => $t(sel).open; }
function dialogClosed(sel) {
  return function () { const d = $t(sel); if (d.open) this.seen = true; return (!!this.seen || !!this.sawClose) && !d.open; };
}

// Step fields: target = lit-up element; dialog = the window this step is about (the bubble sits inside it);
// opener = button that opens that window (lit up if the window was closed); allow = what can be clicked;
// next = show the Next button; until = the step ends by itself when this returns true; quiet = bubble hides while the dialog is open.
const tourSteps = [
  { target: null, page: "map", next: true, title: "Welcome to turtlex!",
    text: "This tour shows how everything works, and you try it with example words. Your own words and progress stay untouched and are back when the tour is over." },
  { target: "#open-settings", page: "map", allow: ["#open-settings"], until: dialogOpened("#settings-dialog"), title: "Settings",
    text: "First choose your languages. Click the gear button." },
  { dialog: "#settings-dialog", opener: "#open-settings", allow: ["#settings-dialog", "#open-settings"], next: true, until: dialogClosed("#settings-dialog"), skipNext: true, title: "Your languages",
    text: "The hint language is the language you already know. It is shown on the left. The answer language is the language you want to learn. Choose them in the window, then press Next." },
  { dialog: "#settings-dialog", opener: "#open-settings", allow: ["#settings-dialog", "#open-settings"], until: dialogClosed("#settings-dialog"), spot: "#settings-save", title: "Your languages",
    text: "Now press Save." },
  { target: "#open-vocab", page: "map", allow: ["#open-vocab"], until: dialogOpened("#vocab-dialog"), title: "Add Vocabulary",
    text: "Now add your first words. Click Add Vocabulary." },
  { dialog: "#vocab-dialog", opener: "#open-vocab", allow: ["#vocab-dialog", "#open-vocab"], mark: "#open-course", until: () => words.length >= 5, title: "Your first subject",
    text: () => "A subject is a group of 5 to 15 words, and every subject becomes a new waypoint on the map. Write one pair per line: the first word is in the language you know, the second in the language you learn. " +
      "(The marked button at the top right adds a whole course at once. You do not need it in this tour.) " +
      (tourHasExamples() ? "Insert the example words, or type 5 or more pairs of your own. Then press Add."
                         : "There are no example words for your language pair, so type 5 or more pairs of your own. Then press Add."),
    extra: { label: "Insert example words", run: () => tourInsertExamples(0), available: tourHasExamples } },
  { target: "#open-vocab", page: "map", allow: ["#open-vocab"], until: dialogOpened("#vocab-dialog"), title: "A second subject",
    text: "Add one more subject so the map grows. Click Add Vocabulary again." },
  { dialog: "#vocab-dialog", opener: "#open-vocab", allow: ["#vocab-dialog", "#open-vocab"], until: () => words.length >= 10, title: "Another 5 words",
    text: () => "Another 5 words, in a new subject. " +
      (tourHasExamples() ? "Insert the example words, or type 5 or more pairs of your own, and press Add."
                         : "Type 5 or more pairs of your own and press Add."),
    extra: { label: "Insert example words", run: () => tourInsertExamples(1), available: tourHasExamples } },
  { target: "#map", page: "map", next: true, title: "The Overview",   // the road only: the bubble sits below it, over the empty violet frame
    text: "This is the Overview. Every circle is a subject and the turtle walks along the path. Red circles are locked, green ones have new words waiting, violet ones have nothing new left. Click a circle to see its words." },
  { target: "#open-new", page: "map", allow: ["#open-new"], until: dialogOpened("#new-dialog"), title: "New words",
    text: "New words must be learned once before you can practice them. Click New words. A short session with four exercises follows, and the tour waits for you." },
  { dialog: "#new-dialog", quiet: true, until: dialogClosed("#new-dialog"), title: "", text: "" },
  { target: "#open-map", page: "map", allow: ["#open-map"], until: () => !$t("#game").hidden, title: "Practice",
    text: "Words you have learned come back in Practice. Click Practice." },
  { target: "#game", page: "game", next: true, allow: ["#game"], until: function () {
      const now = JSON.stringify(progress);
      if (this.start === undefined) this.start = now;
      return now !== this.start; },
    title: "Translate the word",
    text: "Type the translation. You have 3 tries and upper/lower case counts. Green = right letter in the right place, yellow = the letter is in the word but elsewhere, gray = not in the word. Answer one word." },
  { target: "#boxView", page: "game", allow: ["#boxView"], until: dialogOpened("#box-dialog"), title: "The boxes",
    text: "Your words live in boxes. Click one to see what is inside." },
  { dialog: "#box-dialog", opener: "#boxView", allow: ["#box-dialog", "#boxView"], next: true, until: dialogClosed("#box-dialog"), skipNext: true, title: "Box 0 to 8",
    text: "Box 0 holds new words that are not in your pool yet. Words in Box 1 come up often. The higher the box, the less often you see the words. Words in Box 8 are in your long-term memory. If you translate the word in the Practice mode correctly on the first try, the word goes 2 boxes up. On the 2nd or 3rd try it goes 1 box up. If you get it wrong, it goes 2 boxes down. Then press Next." },
  { dialog: "#box-dialog", opener: "#boxView", allow: ["#box-dialog", "#boxView"], until: dialogClosed("#box-dialog"), spot: "#box-close", title: "Box 0 to 8",
    text: "Close the window of this box to continue the tour." },
  { target: "#open-list", page: "game", allow: ["#open-list"], until: dialogOpened("#list-dialog"), title: "Show all words",
    text: "Click Show all words." },
  { dialog: "#list-dialog", opener: "#open-list", allow: ["#list-dialog", "#open-list"], until: dialogClosed("#list-dialog"), spot: "#list-close", title: "All your words",
    text: "Here you see every word with its box. You can search, sort, edit and delete words. Close the window of All words to continue the tour." },
  { target: "#open-backup", page: "game", allow: ["#open-backup"], until: dialogOpened("#backup-dialog"), title: "Import / Export",
    text: "Last stop: click Import / Export." },
  { dialog: "#backup-dialog", opener: "#open-backup", allow: ["#backup-dialog", "#open-backup"], until: dialogClosed("#backup-dialog"), spot: "#backup-close", title: "Keep your words safe",
    text: "Everything is saved only in this browser on this device. Use Export from time to time to save a file with all your words and progress. Import brings them back, for example on another device. Close the window of Import / Export to continue the tour." },
  { target: null, page: "map", next: true, title: "That's it!",
    text: "The example words are removed now and your own words are back. Press the ? button at the top right to see this tour again." }
];
let tourIndex = -1;   // -1 = tour is not running
let tourTimer = null;
const tourEl = $t("#tour");

// Opening the tour: copy the real data away, start empty and reload (the tour continues after the reload).
function startTour() {
  if (tourIndex >= 0 || tourRunIndex() !== null) return;
  const snap = {};
  realKeys().forEach((k) => { snap[k] = localStorage.getItem(k); });
  const raw = JSON.stringify(snap);
  try {
    localStorage.setItem(TOUR_BACKUP_KEY, raw);
    if (localStorage.getItem(TOUR_BACKUP_KEY) !== raw) throw new Error("backup failed");   // not saved: change nothing
  } catch (err) {
    toast("The tour could not start (the browser did not allow saving a backup).", 6000);
    return;
  }
  realKeys().forEach((k) => localStorage.removeItem(k));
  localStorage.setItem("wocable-schema", "2");
  localStorage.setItem("wocable-box0-migrated", "1");
  try { sessionStorage.setItem(TOUR_RUN_KEY, "0"); } catch (err) { /* ignore */ }
  location.reload();
}
// After the reload: show the tour from the saved step on.
function resumeTour(index) {
  tourIndex = Math.min(index, tourSteps.length - 1);
  tourEl.hidden = false;
  enterStep();
  tourTimer = setInterval(tourTick, 200);
}
// Ends the tour (done or skipped): the real data comes back and the page reloads.
function endTour() {
  tourIndex = -1;
  tourPadFor(null, 0);
  clearInterval(tourTimer);
  tourEl.hidden = true;
  try { sessionStorage.removeItem(TOUR_RUN_KEY); } catch (err) { /* ignore */ }
  leaveSandbox();
  localStorage.setItem(TOUR_KEY, "1");
  location.reload();
}

function currentDialog() {
  const open = document.querySelectorAll("dialog[open]");
  return open.length ? open[open.length - 1] : null;
}
function tourAdvance(by) {
  tourIndex += typeof by === "number" ? by : 1;
  if (tourIndex >= tourSteps.length) endTour();
  else enterStep();
}
// Back: the open window is closed (nothing is added) and the step before is shown again; it ends with Next.
function tourBack() {
  if (tourIndex <= 0) return;
  const here = tourSteps[tourIndex], before = tourSteps[tourIndex - 1];
  if (!(here.dialog && before.dialog === here.dialog)) document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  tourIndex--;
  enterStep(true);
}
function tourTick() {
  if (tourIndex < 0) return;
  const step = tourSteps[tourIndex];
  if (!step.manual && step.until && step.until()) { tourAdvance(step.skipNext ? 2 : 1); return; }   // skipNext: the window was closed early, so the "close it" step is not needed
  placeTour();
}

// A new step: remember it, switch the page, write the texts and show/hide the buttons.
function enterStep(manual) {
  const step = tourSteps[tourIndex];
  step.manual = !!manual;   // a step reached with "Back" ends with "Next", not by itself
  try { sessionStorage.setItem(TOUR_RUN_KEY, String(tourIndex)); } catch (err) { /* ignore */ }
  step.seen = !!(step.dialog && $t(step.dialog).open);   // the window was opened by the step before
  step.sawClose = false;
  step.start = undefined;
  for (const el of document.querySelectorAll(".tour-mark")) el.classList.remove("tour-mark");   // small highlight of the step before
  if (step.mark && $t(step.mark)) $t(step.mark).classList.add("tour-mark");
  if (step.page && !currentDialog()) showPage(step.page);
  $t("#tour-title").textContent = step.title || "";
  $t("#tour-text").textContent = typeof step.text === "function" ? step.text() : (step.text || "");
  const last = tourIndex === tourSteps.length - 1;
  const nextBtn = $t("#tour-next");
  nextBtn.hidden = !(step.next || step.manual);   // after "Back" a step is shown with a Next button
  nextBtn.textContent = last ? "Done" : "Next";
  const extra = $t("#tour-extra");
  extra.hidden = !(step.extra && (!step.extra.available || step.extra.available()));
  if (step.extra) extra.textContent = step.extra.label;
  tourEl.classList.toggle("waiting", !step.next);
  $t("#tour-back").hidden = tourIndex === 0;
  const target = step.target ? $t(step.target) : null;
  if (target && !step.dialog) target.scrollIntoView({ block: "nearest" });
  placeTour();
  if (!nextBtn.hidden) nextBtn.focus();
  else if (!extra.hidden) extra.focus();
}

// Extra room at the bottom of a window while the bubble sits over it (phone). Removed again when the step is over.
let tourPadded = null;
function tourPadFor(dialog, px) {
  if (tourPadded && tourPadded !== dialog) { tourPadded.style.paddingBottom = ""; tourPadded = null; }
  if (dialog) {
    const fresh = tourPadded !== dialog;
    dialog.style.paddingBottom = px + "px";
    tourPadded = dialog;
    if (fresh) requestAnimationFrame(() => { dialog.scrollTop = dialog.scrollHeight; });   // the buttons of the window show up above the bubble
  }
}
// Puts the bubble into the open dialog of the step (or the page) and the light hole around the target.
function placeTour() {
  if (tourIndex < 0) return;
  const step = tourSteps[tourIndex];
  const dlg = currentDialog();
  const expected = step.dialog ? $t(step.dialog) : null;
  const expectedOpen = !!(expected && expected.open);
  // another window (a peek window, say) is open, or this step lets you work alone: the bubble waits
  const paused = step.quiet ? !!dlg : !!(dlg && dlg !== expected);
  tourEl.hidden = paused;
  if (paused) { tourPadFor(null, 0); return; }
  const host = expectedOpen ? expected : document.body;
  if (tourEl.parentNode !== host) {
    const hadFocus = tourEl.contains(document.activeElement);
    host.appendChild(tourEl);
    if (hadFocus) (!$t("#tour-next").hidden ? $t("#tour-next") : $t("#tour-extra")).focus();
  }
  const sel = step.dialog ? (expectedOpen ? (step.spot || step.dialog) : step.opener) : step.target;
  const target = sel ? $t(sel) : null;
  const r = target ? target.getBoundingClientRect() : null;
  const hasTarget = !!(r && r.width > 0 && r.height > 0);
  // a window that fills the whole screen (Add Vocabulary, All words): no dim layer and no hole, the bubble goes to a corner
  const fullScreen = hasTarget && expectedOpen && !step.spot && r.width >= innerWidth - 4 && r.height >= innerHeight - 4;
  tourEl.classList.toggle("no-target", !hasTarget || fullScreen);
  tourEl.classList.toggle("bare", fullScreen);
  const bubble = $t(".tour-bubble");
  const hole = $t(".tour-hole");
  const w = bubble.offsetWidth, h = bubble.offsetHeight;
  if (!hasTarget) {   // no target: bubble in the middle of the screen
    tourPadFor(null, 0);
    bubble.style.left = Math.max(8, (innerWidth - w) / 2) + "px";
    bubble.style.top = Math.max(8, (innerHeight - h) / 2) + "px";
    return;
  }
  const pad = 6;
  if (fullScreen && innerWidth > 600) {
    tourPadFor(null, 0);
    bubble.style.left = (innerWidth - w - 8) + "px";
    const marked = step.mark ? $t(step.mark) : null;   // a marked button stays visible: the bubble sits below it
    bubble.style.top = (marked ? marked.getBoundingClientRect().bottom + 12 : 8) + "px";
    return;
  }
  // phone: the bubble sits at the bottom of the screen and the window gets room under its content, so nothing is covered
  const phoneDialog = expectedOpen && innerWidth <= 600;
  tourPadFor(phoneDialog ? expected : null, h + 24 + bottomGap());
  hole.style.left = (r.left - pad) + "px";
  hole.style.top = (r.top - pad) + "px";
  hole.style.width = (r.width + 2 * pad) + "px";
  hole.style.height = (r.height + 2 * pad) + "px";
  // a window that does not fill the screen: the bubble sits beside it when there is room, so the window stays readable
  if (expectedOpen && innerWidth > 600 && !fullScreen) {
    const dr = expected.getBoundingClientRect();
    const place = (left) => { bubble.style.left = left + "px"; bubble.style.top = Math.max(8, Math.min(dr.top, innerHeight - h - 8)) + "px"; };
    const slack = 40;   // may cover a little of the window's edge
    if (dr.right + 16 + w - slack <= innerWidth) { place(Math.min(dr.right + 16, innerWidth - w - 8)); return; }
    if (dr.left - 16 - w + slack >= 0) { place(Math.max(8, dr.left - 16 - w)); return; }
  }
  // bubble below the target, or above it; if neither fits it goes to the side with more room
  const below = innerHeight - r.bottom - pad - 12, above = r.top - pad - 12;
  let top;
  if (phoneDialog) top = innerHeight - h - 8 - bottomGap();
  else if (below >= h) top = r.bottom + pad + 12;
  else if (above >= h) top = r.top - pad - 12 - h;
  else top = below >= above ? innerHeight - h - 8 : 8;
  bubble.style.top = Math.max(8, top) + "px";
  bubble.style.left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8) + "px";
}

// While a step waits, only the lit-up parts can be used. Everything else is blocked.
function tourBlocks(e) {
  if (tourIndex < 0 || tourEl.hidden) return;
  const step = tourSteps[tourIndex];
  if (step.quiet) return;
  const t = e.target;
  if (t instanceof Node) {
    if (tourEl.contains(t)) return;
    if (step.mark && $t(step.mark) && $t(step.mark).contains(t)) { e.stopPropagation(); e.preventDefault(); return; }   // only shown, not used in the tour
    for (const sel of step.allow || []) {
      const el = $t(sel);
      if (el && el.contains(t)) return;
    }
  }
  e.stopPropagation();
  e.preventDefault();
}

$t("#tour-next").addEventListener("click", () => tourAdvance(1));
$t("#tour-back").addEventListener("click", tourBack);
// After the first "Next" the tour has really started: leaving it asks first
function tourSkip() {
  if (tourIndex >= 1 && !confirm("Do you really want to close the tour? Your own words stay safe, and the ? button starts the tour again.")) return;
  endTour();
}
$t("#tour-skip").addEventListener("click", tourSkip);
$t("#tour-extra").addEventListener("click", () => { const st = tourSteps[tourIndex]; if (st && st.extra) st.extra.run(); });
$t("#open-help").addEventListener("click", startTour);
window.addEventListener("resize", placeTour);
// a window of the step was closed (also when it happened between two checks)
document.addEventListener("close", (e) => {
  const st = tourSteps[tourIndex];
  if (st && st.dialog && e.target instanceof Element && e.target.matches(st.dialog)) st.sawClose = true;
}, true);
// Escape skips the tour, but only when no window is open (inside a window it closes the window)
document.addEventListener("keydown", (e) => {
  if (tourIndex >= 0 && e.key === "Escape" && !currentDialog()) { e.preventDefault(); e.stopPropagation(); tourSkip(); }
}, true);
["click", "mousedown", "pointerdown", "touchstart", "keydown", "keyup", "keypress", "dblclick", "contextmenu"]
  .forEach((type) => document.addEventListener(type, tourBlocks, true));

//---------- start ----------
// Order matters: load the saved words first, give them topics, convert old progress to the box 0 system,
// then build the box overview, fill it with the counters and finally start the first round.
buildLogos();
// The logo (also the small one inside every window) leads to the Overview from anywhere.
// What would be lost by leaving is listed first; the person can stay.
function unsavedWork() {
  const lost = [];
  if (document.querySelector("#vocab-dialog").open && document.querySelector("#vocab-text").value.trim()) {
    lost.push("the word pairs you typed in Add Vocabulary (not added yet)");
  }
  if (listDialog.open && listMode === "edit" &&
      editRows.some((r) => r.hintInput.value !== r.w.hint || r.targetInput.value !== r.w.target ||
                           (r.topicInput && r.topicInput.value !== r.w.topic))) {
    lost.push("your edits in Show all words (not saved yet)");
  }
  if (newDialog.open && session && !newDialog.classList.contains("finished")) {
    lost.push("your progress in the New words session");
  }
  return lost;
}
function goToOverview() {
  const lost = unsavedWork();
  if (lost.length && !confirm("If you leave now, " + lost.join(" and ") + " will be lost. Leave anyway?")) return;
  if (tourIndex >= 0) endTour();
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  showPage("map");
}
document.querySelectorAll(".logo").forEach((el) => {
  el.setAttribute("role", "button");
  el.tabIndex = 0;
  el.setAttribute("aria-label", "turtlex - go to the Overview");
  el.title = "Overview";
  el.style.cursor = "pointer";
  el.addEventListener("click", goToOverview);
  el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goToOverview(); } });
});
loadWords();
ensureTopics();    // every word needs a topic (old words get "Grundwortschatz")
migrateToIds();    // every word gets an id and the progress moves to the ids (once)
migrateToBox0();   // must run after loadWords() and before the first view/game
applyLanguageToPage();   // language and direction of the page parts
buildView();
updateView();
newGame();
showPage("map");   // the Overview (the map) is the home screen; the "Practice" button leads to the game
mapReady = true;
// the tour continues after its reload; new users get the tour once
if (tourRunIndex() !== null) resumeTour(tourRunIndex());
else if (isFirstVisit && !localStorage.getItem(TOUR_KEY)) startTour();