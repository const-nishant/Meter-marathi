# Test log

Only what was run is written here. No driver test has been recorded yet.

## Automated

`npm test` runs the Vitest tests and type-checks the Worker: 719 tests pass
(29 December). No test calls Sarvam.

## Judge against labelled replies

- 26 December: 26 of 30 labelled replies matched, before the judge fixes.
- 29 December, five newest lessons: 50 replies (one good and one off-topic per
  line), all judged as expected. Typed text, not speech.
- 29 December, one Hindi reply per new lesson: four were turned back.
  "साठ रुपये हुए हैं।" passed, with a tip to say it in Marathi.

## Screens

Run in a headless browser at phone size, with computer-made speech.

- Live site, 29 December: the pages, a full five-question drill, hard mode,
  a Hindi reply, "How do I say this?" and a drawn test sign.
- Local server, 29 December: the full ten-line ride to its summary, a five-question
  quiz, both replay buttons, one help phrase, the progress card's counts,
  favourites and joining a stand group.
- Built site with made-up API answers, 29 December: every page of the new features
  at 360 and 320 px wide, a full ride with one retry, saving the progress card as a
  picture, and slow replay marking each word on all lines of the five newest lessons.

## Known limits

- A Hindi reply mixed with words that Marathi shares can pass.

## Not tested yet

- A real phone with a real voice, camera and street sign.
- Sharing the progress card through the phone's share menu.
- The word times of slow replay, by ear. They were read from the sound's picture.
- A test with drivers.
- A recorded check of the Marathi by a named fluent speaker.
