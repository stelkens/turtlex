# turtlex

turtlex is a small vocabulary trainer in the style of Wordle. You see a word (the *hint*, in the language you know), type its translation (the *answer*, in the language you learn) and get colored feedback for every letter. Words move between learning boxes (Leitner system): words you know well show up less often, words you struggle with show up more often.

It runs completely in the browser. There is no account and no server: your words and your progress are stored in your own browser (`localStorage`).

## Try it out

**https://stelkens.github.io/turtlex/**

Open the link in any modern browser, on a PC or on a phone. No sign-up needed. On your first visit a short interactive **tour** shows how everything works. The **?** button at the top right starts it again.

## The tour

The tour darkens the page, lights up one element at a time and waits until you really click it (settings, Add Vocabulary, New words, Practice, boxes, Show all words, Import / Export). In Add Vocabulary the button **Add a course** is only marked with a small pulsing ring (you do not need it in the tour). You can go back with **Back** and leave with **Skip tour** (it asks first).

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
- The button **Add a course** (top right of the window) adds a whole course at once, see [Courses](#courses). Next to it, **Share your own words** adds the list of a friend and exports your own words, see [Sharing your own words](#sharing-your-own-words).
- The buttons **Cancel**, **Keyboard** and **Add** sit directly under the text field, so they stay in reach when the on-screen keyboard is open.

Open **Show all words** to see everything, sort it, search it, filter it by **subject** (drop-down "All subjects"), edit hints, answers and subjects, and delete words. Reverse cards can be edited and deleted too.

## Learning new words

New words start in box 0. The button **New words** starts a session with up to 5 words of the next subject:

1. **Read out loud**: read each word pair.
2. **Connect the words**: click the hint, then its answer.
3. **Write the word**: type the word; the letters are shown as clickable tiles to help.
4. **Final test**: like the normal game. Words you get right in at most 3 tries move to box 1. The others repeat stages 3 and 4.

Words that share a hint or an answer are never put into the same session. This check is as strict as the game: `sie` and `Sie` are different words and may appear together. The button is locked when there are no new words, or when box 1 already has **30 or more** words (one more for every 10 words above 100 vocabulary words). Practice first, then add new ones.

## Overview (the map)

The Overview is the start page. Every subject is a circle on a road, with a turtle walking along it:

- **Red** (locked): the subject above is not finished yet. The turtle cannot go there.
- **Green**: there are new words waiting. Click it and press **New words** (or Enter).
- **Dark violet**: nothing new left in this subject.
- **Blue** (📕 / 📖): a **grammar point**, a short text from a course. It opens like a book: a closed book 📕 means you have not read it yet, an open book 📖 means you have. Long texts are split into pages (Back / Next). Opening a grammar point counts as reading it, and the next circle opens. Foreign words in the text are shown in blue and bold.

The next circle opens when **all words of the subject above are at least in box 1**. Opened circles stay open, and a small event window tells you when something new happens (new path, new circle, silver, gold).

Click a circle and the turtle walks there; a small window next to the circle lists its words: gold first, then silver, then words in practice, then words still waiting (Box 0). Long lists show a **+ more** button. The window does not block anything: you can keep walking with the turtle, and Enter or Esc closes it. The arrow keys (all four) move the turtle from circle to circle, wherever the keyboard focus is (not while you type in a field or while a window is open). The turtle gets the focus whenever you come back to the Overview or a window closes; a click on the violet background does the same. On a long map a small **mini map** on the left shows where you are and lets you jump. On a phone the window is a sheet at the bottom of the screen.

The **Practice** / **Overview** button at the top switches between game and map; the logo always leads to the Overview (it warns first if you would lose something you have not saved).

## Courses

A **course** is a ready-made list of subjects and grammar points in learning order. Open **Add Vocabulary** and press **Add a course**:

- The window lists the **free starter courses** of this site (with language pair, level, author and license). Press **Add**.
- A bought or downloaded course is added from a **file** (Choose file) or by pasting its text.
- A course is **added**, nothing is replaced: new subjects and grammar points follow at the end of your map, in the course order, and everything starts in box 0.
- **Language pair:** if your list is empty, the languages are set to the ones of the course. If you already have words in another language pair, turtlex asks first and offers to **start a new list** for the course. A backup file of the old list is saved first (you can untick this, see Import / Export), so you can come back later with Import.
- **Words you already have** (same hint and answer) are **not duplicated**: if you wrote them yourself, they move into the course subject and keep their box. A subject you emptied this way leaves the map (grammar points stay in place), a subject that became smaller than 5 words can be filled up with Add Vocabulary.
- **Same subject name:** your own subject is never touched. The subject of the course gets a number, for example "Food (2)".
- **Starter and full course:** if a full course is built on a starter (`"extends"` in the course file), turtlex recognizes the starter. Its subjects, grammar points and your progress stay as they are, and only the new parts are added behind it. This also works the other way round: adding the starter to a full course changes nothing.
- A window at the end shows what was added, moved or kept.
- A file that is a backup is refused here, and a course file is refused in Import / Export, with a hint where it belongs.

### Course file

A course is a JSON file. Subjects hold 5 to 15 word pairs (`hint` and `answer`). A grammar point has a `text` (a list of paragraphs, `*word*` marks a foreign word):

```json
{
  "format": "turtlex-course",
  "version": 1,
  "id": "en-de-a1-1",
  "extends": "en-de-starter",
  "title": "English → German: A1.1",
  "description": "...",
  "hintLang": "en",
  "targetLang": "de",
  "level": "A1",
  "author": "turtlex",
  "license": "...",
  "subjects": [
    { "name": "A1.1 Greetings", "words": [ { "hint": "hello", "answer": "hallo" } ] },
    { "type": "grammar", "name": "A1.1 Grammar: du and Sie", "text": ["First paragraph.", "*du*: one person."] }
  ]
}
```

The free starters live in the folder `courses/` of this repository. Add a file there and list it in `courses/index.json` to show it in the window. The list needs the page to be served by a web server (GitHub Pages is fine); when the page is opened as a plain file, use **Choose file** instead.

### Sharing your own words

The button **Share your own words** (next to **Add a course** in Add Vocabulary) opens a small window with two buttons. **Add a list from a friend** opens a window for a file or pasted text, just like a course. **Export your own words** opens a window that turns the subjects you wrote yourself into a file. Both have a Back button. Give it a title (description, level, author and credit are optional) and press **Export your own words**. The file is saved as `<hint>_<target>_turtlex_course_<title>.json`; pass it on to friends, who add it in the same window. Only your own words are included: subjects that came from a course, reverse cards, grammar points and your progress are never exported. Only subjects with 5 to 15 words are exported; the others are left out and the window names them. Every export keeps the same course id, so a newer file from you is recognized as an update. Before every export you have to tick a box confirming that the words are your own, or free of copyright, and that you are allowed to share them.

**Group lists:** a list made this way can be worked on together. Friends add the file, add words to the same subjects and export it again with the same list id. When the file comes back, the new words are added to the matching subjects (no `(2)` subjects, progress stays). Words from a shared list (id starts with `shared-`) can be passed on; words from real turtlex courses never can. Deleted or changed words are not passed on, and a subject still holds at most 15 words.

## FAQ

`faq.html` is a plain page with folding questions (no script). It is linked at the bottom of the app next to Privacy and Imprint. To add a question, copy one `<details>` block in the file.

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

The gear button (⚙️) at the top right opens the **settings**. Choose the language of the hints (the language you know) and of the answers (the language you learn), and the writing direction (automatic by language, left to right, or right to left). Arabic, Hebrew, Persian, Urdu and some other languages are written right to left. One word list uses one pair of languages. The settings have two tabs: **Language** and **Import / Export**. They are saved in your browser and are part of the backup.

The **Keyboard** button shows an on-screen keyboard that follows the language of the answer (reverse cards swap the languages). It has Shift, Space and Backspace, and keys light up when you type on your real keyboard.

- Layouts: Arabic, Turkish, Vietnamese (with tone keys), German, English, and many other Latin-script languages with their special letters. For other languages (for example Russian, Greek, Hebrew, Chinese, Japanese) the keyboard has only the emoji panel; use the keyboard of your device for letters. The 😀 key opens an emoji panel in every language. The settings window tells you if a keyboard exists for the chosen language.
- It is also used in **Add Vocabulary** (before the `;` of a line the hint language, after it the answer language) and while editing in **Show all words**.
- Show or hide it with the button. The choice is remembered. It is on by default on a PC and off on phones.
- Guessing stays strict: only the exact answer counts, including accents, tone marks and case.

## Import / Export (backup)

The data lives only in the browser you are using. If you clear your browser data, it is gone. Use **Import / Export** (small button at the top right):

- **Export** creates a file with all words, grammar points, progress, map state and settings. The file name starts with the languages, for example `de_en_turtlex_export_2026-12-14.json`.
- **Import** replaces everything with a backup. Use it to continue on another device or browser. Backups from older versions can still be imported. If you already have words, a **backup file of your current list is saved first**. A tick box in the Import window lets you skip this for one import, for example when you just made a backup.
- In the **settings** the tab **Import / Export** has the option to switch this automatic backup off (it also applies when a course starts a new list).

Make a backup from time to time! Every visitor has their own words and progress, stored in their own browser.

## Privacy

There are no accounts, no cookies and no server that stores your words. See `datenschutz.html` (privacy policy, German) and `impressum.html` (legal notice, German).

The page counts visits with [GoatCounter](https://www.goatcounter.com) using only a tiny counting image (no script, no cookies). Your words and your progress are never sent anywhere. Visitors can switch the counting off with a button on the privacy page.
