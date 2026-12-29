# Meter Marathi

A 3-minute spoken Marathi drill for auto drivers, with corrections in Hindi.

**Live: https://meter-marathi.const-nishant.workers.dev**

Open it on a phone or computer with a microphone. No sign-up.
[Results so far](https://meter-marathi.const-nishant.workers.dev/api/results)
(these counts include the team's own testing).

| Home | Drill |
| --- | --- |
| <img src="docs/demo/home.png" alt="Home page explaining the drill in Hindi, with a start button" width="260"> | <img src="docs/demo/drill.png" alt="Drill screen with a passenger's line in Marathi and a hold-to-speak mic button" width="260"> |


**Languages:** the driver picks the language they understand and learns Marathi from it: Hindi, Bengali, Tamil, Telugu, Kannada, Malayalam, Gujarati, Punjabi or Odia. All but Hindi are in beta until a fluent speaker has checked them.

## The problem

Many auto drivers in Maharashtra speak Hindi and need everyday Marathi with
passengers. Meter Marathi lets them practise by speaking, not reading lessons.

## What you can do

- **Lessons:** short rides where you answer the passenger aloud.
- **How do I say this?** Say a sentence in Hindi, then read and hear it in Marathi.
- **Read the board:** photograph a Marathi sign and get its meaning in Hindi.
- **Weak phrases:** lines that were not right the first time come back to practise.
- **Daily question and word:** one line to answer and one word to learn each day.
- **Phrase book:** every passenger line with its audio, replies and a Hindi hint.
  Star the ones you want to keep.
- **Full ride:** one run from pickup to payment.
- **Hear yourself:** play your reply next to the model reply.
- **Listening quiz:** hear a line and tap what it is about.
- **Help phrases:** one tap says an urgent sentence in Marathi.
- **Progress card:** a picture of your counts to send to your family.
- **Stand group:** drivers who share a code see their total, with no names.
- **Two levels:** the hard one hides the passenger's text and changes how fast
  they speak.
- **Slow replay:** marks each word of the passenger's line as it is spoken.
- **Traffic noise:** turn it on to practise listening on a busy road.
- **Polite replies:** a reply that works but sounds too familiar gets a tip.
- **Install:** where the browser allows it, add the app to the home screen.
- **Wrong verdict?** A button under each drill verdict reports it.

## Try it in one minute

1. Open the demo and tap **अभ्यास शुरू करें** (start practice).
2. Allow the microphone.
3. The passenger asks: **दादा, रिक्षा रिकामी आहे का?** (Is the rickshaw free?)
4. Hold the mic button and answer: **हो, रिकामी आहे. बसा.** (Yes, it is. Sit.)
5. Release. You see what was heard, whether it works, and a tip in Hindi.

If a reply does not work, you get one retry and a phrase to say, and the tip is
read out in Hindi. At the end you see which lines to practise again.

There are eleven lessons, chosen on the home page: destination, route, payment,
CNG, helping a passenger, fares and numbers, time and distance, trouble on the
road, places nearby, bargaining over the fare and a surprise question, which asks
one line picked at random.

## How it works

```
Phone (Astro + React)
  │
  ▼
Cloudflare Worker (Hono)
  ├─ POST /api/turn   a reply in the drill
  │     Saaras        speech to Marathi text
  │     Sarvam 105B   would the passenger understand it? tip in Hindi
  │     Bulbul        reads the tip aloud
  ├─ POST /api/say    "How do I say this?"
  │     Saaras        speech to Hindi text
  │     Sarvam 105B   Hindi to spoken Marathi
  │     Bulbul        says the Marathi
  ├─ POST /api/read   "Read the board"
  │     Sarvam Vision reads the Marathi in the photo
  │     Sarvam 105B   Marathi to Hindi
  │     Bulbul        reads the meaning aloud
  ├─ POST /api/group  a stand group's totals (no Sarvam call)
  └─ D1               attempts, reports, group counts and the day's usage
```

A clearly Hindi reply is turned back without asking the model, and the tip about
polite replies comes from a fixed word list. Each day has a cap on calls to Sarvam,
with a share for each caller.

| Sarvam product | What it does here | Code |
| --- | --- | --- |
| Saaras `saaras:v4` | Turns the driver's Marathi, or Hindi, into text | `worker/sarvam.ts` |
| Sarvam 105B `sarvam-105b` | Judges meaning, not accent or grammar | `worker/judge.ts` |
| Sarvam 105B `sarvam-105b` | Puts a Hindi sentence into Marathi | `worker/translate.ts` |
| Sarvam 105B `sarvam-105b` | Puts the text of a sign into Hindi | `worker/meaning.ts` |
| Sarvam Vision | Reads Marathi text from a photo | `worker/vision.ts` |
| Bulbul `bulbul:v4-flash` | Speaks the Hindi tips and meanings, and the translated Marathi | `worker/tts.ts` |
| Bulbul `bulbul:v4-flash` | Made the Marathi clips that ship with the site, once | `scripts/audio.ts` |

`GET /api/results` shows tries and passes for each passenger line.

## Status

Working: eleven lessons judged live, the passenger's voice, spoken Hindi tips,
"How do I say this?", "Read the board", a summary screen and a results page.

The Marathi lines and translations have not yet been checked by a fluent speaker.

## Run it locally

You need Node.js 22.23.4 or later and a
[Sarvam API key](https://dashboard.sarvam.ai).

```sh
git clone https://github.com/const-nishant/meter-marathi.git
cd meter-marathi
npm ci
cp .dev.vars.example .dev.vars   # then add your key to .dev.vars
npx wrangler d1 migrations apply meter-marathi --local
npm run build
npx wrangler dev
```

Open http://localhost:8787. Git ignores `.dev.vars`; never commit it.

| Command | What it does |
| --- | --- |
| `npm test` | Runs the tests and type-checks the Worker; needs no key |
| `npm run build` | Builds the site into `web/dist` |
| `npm run dev -w web` | Starts the site only, with live reload |
| `npx wrangler dev` | Serves the built site and the API |

## Folders

| Path | Contents |
| --- | --- |
| `web/` | Astro site |
| `worker/` | API |
| `lessons/` | Lesson text, one JSON file per lesson |
| `shared/` | Types used by both |
| `migrations/` | D1 tables |
| `tests/` | Tests |
| `docs/` | [Test log](docs/testing.md) and screenshots |

## Privacy

If you tap “This was wrong”, we save your random device id, the line, the
attempt, the verdict and the time.

The recording is sent to Sarvam AI to be understood. A photo of a sign is also sent
to Sarvam AI, which keeps uploads for 45 days by default. This app does not store
audio, transcripts, translations or names. An attempt log holds only a random
device id, the lesson and line, the attempt number, the verdict and the time.
How each line went is also saved in the browser, on your phone, as are your
favourites. Your own recording stays in memory for replay and is not saved. If you
join a stand group, we save the group code, your random device id and how many
lines you got right. To limit daily use,
the server counts calls under a scrambled code made from your network address. The
code changes every day, and old counts are deleted.

## License

[MIT](LICENSE)
