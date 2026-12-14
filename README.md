# Turtlex

Turtlex is a small vocabulary trainer in the style of Wordle. You see a word (the *hint*, in the language you know), type its translation (the *answer*, in the language you learn) and get colored feedback for every letter. Words move between learning boxes (Leitner system): words you know well show up less often, words you struggle with show up more often.

It runs completely in the browser. There is no account and no server: your words and your progress are stored in your own browser (`localStorage`).

## Try it out

**https://YOUR-USERNAME.github.io/turtlex/**

Open the link in any modern browser, on a PC or on a phone. No sign-up needed. On your first visit a short interactive **tour** shows how everything works. The **?** button at the top right starts it again.

## The tour

The tour darkens the page, lights up one element at a time and waits until you really click it (settings, Add Vocabulary, New words, Practice, boxes, Show all words, Import / Export). You can go back with **Back** and leave with **Skip tour** (it asks first).

The tour runs in a **practice space** with example words: your own words and progress are copied away when it starts and put back exactly as they were when it ends. If you close the tab during the tour, they are restored on your next visit. The example words exist for English, German, Spanish, French and Italian; for other language pairs you type your own words.

## Playing

- You get **3 tries** per word. Guessing is **case-sensitive**: `Haus` and `haus` are different answers. Only the different apostrophe characters are treated as equal.
- Letter colors: green = right letter in the right place, yellow = letter is in the word but elsewhere, gray = not in the word. Words with several parts are checked part by part.
- If all letters you typed are green but the word is longer, empty boxes at the end show that letters are still missing.
- After each word a result window shows the word pair and how the word moved between boxes.

### The boxes

Every word is in one of the boxes 0 to 8. The overview below the game shows how many words are in each box. **Click a box** to open it and see its words (like looking into a cardboard box from above); an empty box has cobwebs and a spider.

| Box | Meaning |
| --- | --- |
| 0 | New word, not learned yet. Never asked in the normal game. |
| 1 to 8 | Word is in practice. The higher the box, the less often it is asked. |

How a word moves:

- Right in 1 try: **+2 boxes**
- Right in 2 or 3 tries: **+1 box**
- Wrong after 3 tries: **-2 boxes** (but never back to box 0)

## Adding words

Open **Add Vocabulary**, choose a **subject** and enter one pair per line, `hint ; answer`. Separate with `;` or a Tab (so you can paste from a spreadsheet):

```
dog ; Hund
cat [Tab] Katze
```

- A **subject** groups words (for example "Body" or "Animals"). A subject holds **5 to 15 words**, and a new subject needs at least 5 words in its first chunk. If a subject is full, the overflow goes into the next one automatically ("Basic" becomes "Basic 2" and so on).
- Only an identical pair (hint **and** answer, upper/lower case ignored) is a duplicate. The same hint or the same answer with a different partner is fine, so you can have `you ; du` and `you ; Sie` in one subject. Emojis work as hints or answers.
- After **Add** you land on the map, and the turtle shows the new circle.

Open **Show all words** to see everything, sort and search it, edit hints, answers and subjects, and delete words. Reverse cards can be edited and deleted too.

## Learning new words

New words start in box 0. The button **New words** starts a session with up to 5 words of the next subject:

1. **Read out loud**: read each word pair.
2. **Connect the words**: click the hint, then its answer.
3. **Write the word**: type the word; the letters are shown as clickable tiles to help.
4. **Final test**: like the normal game. Words you get right in at most 3 tries move to box 1. The others repeat stages 3 and 4.

Words that share a hint or an answer are never put into the same session. The button is locked when there are no new words, or when box 1 already has **25 or more** words. Practice first, then add new ones.

## Overview (the map)

The Overview is the start page. Every subject is a circle on a road, with a turtle walking along it:

- **Red** (locked): the subject above is not finished yet. The turtle cannot go there.
- **Green**: there are new words waiting. Click it and press **New words** (or Enter).
- **Dark violet**: nothing new left in this subject.

The next circle opens when **all words of the subject above are at least in box 1**. Opened circles stay open, and a small event window tells you when something new happens (new path, new circle, silver, gold).

Click a circle and the turtle walks there; a small window next to the circle lists its words: gold first, then silver, then words in practice, then words still waiting (Box 0). Long lists show a **+ more** button. The window does not block anything: you can keep walking with the turtle, and Enter or Esc closes it. The arrow keys (all four) move the turtle from circle to circle. On a long map a small **mini map** on the left shows where you are and lets you jump. On a phone the window is a sheet at the bottom of the screen.

The **Practice** / **Overview** button at the top switches between game and map; the logo always leads to the Overview (it warns first if you would lose something you have not saved).

## Silver and gold

- A word that reaches **box 8** becomes **silver**. A **reverse card** (hint and answer swapped) is added to box 1.
- When the reverse card reaches box 8 as well, the word becomes **gold**.
- A word loses its silver and gold when it falls back into box 1. Gold is also lost when the reverse card falls into box 1.
- On the map the circle fills from the left with gold, then silver. Below the name you see how many words are silver and gold.
- Reverse cards do not count as subject words, but they count in the boxes. They are marked with a ↔ in the word list and are deleted together with their original word.
- A reverse card is made once, when the word becomes silver. If you delete a card by mistake, it does **not** come back by itself. While the word is still silver and in box 8, the word list shows a **Restore card** button.

### Hall of Brain

With your first silver word an event window shows the new **🏆 Hall of Brain** button, which lives under the title of **Show all words**. It lists the total number of silver and gold word pairs, then all silver pairs, then all gold pairs (a gold word is only listed under gold).

## Languages, writing direction and keyboard

The gear button (⚙️) at the top right opens the **settings**. Choose the language of the hints (the language you know) and of the answers (the language you learn), and the writing direction (automatic by language, left to right, or right to left). Arabic, Hebrew, Persian, Urdu and some other languages are written right to left. One word list uses one pair of languages. The settings are saved in your browser and are part of the backup.

The **Keyboard** button shows an on-screen keyboard that follows the language of the answer (reverse cards swap the languages). It has Shift, Space and Backspace, and keys light up when you type on your real keyboard.

- Layouts: Arabic, Turkish, Vietnamese (with tone keys), German, English, and many other Latin-script languages with their special letters. For other languages (for example Russian, Greek, Hebrew, Chinese, Japanese) the keyboard has only the emoji panel; use the keyboard of your device for letters. The 😀 key opens an emoji panel in every language. The settings window tells you if a keyboard exists for the chosen language.
- It is also used in **Add Vocabulary** (before the `;` of a line the hint language, after it the answer language) and while editing in **Show all words**.
- Show or hide it with the button. The choice is remembered. It is on by default on a PC and off on phones.
- Guessing stays strict: only the exact answer counts, including accents, tone marks and case.

## Import / Export (backup)

The data lives only in the browser you are using. If you clear your browser data, it is gone. Use **Import / Export** (small button at the top right):

- **Export** creates a file with all words, progress, map state and settings. The file name starts with the languages, for example `de_en_turtlex_export_2026-12-14.json`.
- **Import** replaces everything with a backup. Use it to continue on another device or browser. Backups from older versions can still be imported.

Make a backup from time to time! Every visitor has their own words and progress, stored in their own browser.

## Privacy

There are no accounts, no cookies and no server that stores your words. See `datenschutz.html` (privacy policy, German) and `impressum.html` (legal notice, German).

The page counts visits with [GoatCounter](https://www.goatcounter.com) using only a tiny counting image (no script, no cookies). Your words and your progress are never sent anywhere. Visitors can switch the counting off with a button on the privacy page.

## For developers

Plain HTML, CSS and JavaScript, no build step. Open `index.html` in a browser or serve the folder with any static server (for example `python3 -m http.server`). It is hosted on GitHub Pages.

**Updating the page:** the files are loaded as `style.css?v=1` and `script.js?v=1` in `index.html`. Raise the number with every update of these files, so browsers load the new version instead of an old cached copy.

| File | Content |
| --- | --- |
| `index.html` | Page structure and all windows |
| `style.css` | Design |
| `script.js` | All logic (boxes, subjects, new-words session, map, silver and gold, keyboard, tour, backup) |
| `datenschutz.html` | Privacy policy (German) |
| `impressum.html` | Legal notice (German) |
