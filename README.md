<div align="center">

<img src="docs/face.png" width="80" alt="The smith's face in pixels: orange beard, round glasses, bandana">

# Ramblesmith

**Ramble tonight. Read it tomorrow.**

<img src="docs/scene.gif" width="840" alt="A pixel dwarf hammers a book on an anvil beside a fire, while a floating eye watches him work">

[Give him a ramble](https://ramblesmith-car3r.sprites.app) · [How he works](#what-happens-overnight) · [Is he really working?](#is-he-really-working)

</div>

You know that story that's been stuck in your head for years? The one you'd write if you ever sat down to write it?

Don't sit down. Press record and ramble about it, umms and all. You get a ticket with three words on it. While you sleep, a grumpy blacksmith hammers your ramble into a finished short story, and a floating eye called the Foreman sends it back until it's good. In the morning your ticket opens a finished book, along with a CCTV tape of the night.

I built it for [Fly.io Hack-mas 2026](https://fly.io/hackmas/). It lives on a [Sprite](https://fly.io/sprites), which sleeps when nobody needs it and wakes up for the night shift.

## A real night

This is from his log for *The Damson Pot*, which is on the shelf in the app. It started as a test ramble ([`samples/lighthouse.txt`](samples/lighthouse.txt)) about an old woman in a lighthouse who posts letters in jam jars.

| Time | Who | What happened |
| --- | --- | --- |
| 4:32:43 | Smith | Pulls 6 ideas out of the ramble. |
| 4:33:03 | Smith | Heats up three plans: The Jam-Jar Oracle, The Inspector's Audit, The Clerk of Sunken Things. |
| 4:33:27 | Foreman | Bins two of them. One told the story through a goat. |
| 4:36:34 | Smith | Finishes draft 1, 3,793 words. |
| 4:37:42 | Foreman | Reads only the first part and guesses the ending. |
| 4:37:56 | Foreman | Sends it back. "A predictable mercy, but the mechanics of the drainpipe save it from being mere sentiment." |
| 4:40:26 | Smith | Puts it back in the fire. Draft 2, 3,616 words. |
| 4:40:54 | Foreman | Lets it through. |
| 4:42:19 | Smith | Mends 3 small things the Foreman pointed at. |
| 4:42:28 | Smith | Nothing left to do. Asleep. |

## What happens overnight

1. **He listens.** He lists the ideas in your ramble, and each one has to come with your exact words. Code checks the quote is really in there, so he can't slip in ideas of his own and say they were yours.
2. **He plans three different stories.** The Foreman keeps one and has to give a reason for binning each of the others.
3. **He writes it.** Every paragraph is marked with the idea it came from, or as new.
4. **The Foreman guesses the ending.** He only gets to see the first 55%. If he guesses right, the ending is too obvious and it goes back.
5. **The Foreman judges the whole thing.** Does somebody want something badly? Does it cost them? Could any scene go without being missed? Plain code checks the length, the stock AI phrases, and that none of your main ideas went missing.
6. **He rewrites it,** up to twice. If nothing passes, you get the best draft, and the tape says so.

If the Sprite restarts halfway, he carries on from the last finished step.

Your story is private unless you say otherwise. If you like it, you can put it on his shelf for anyone to read, with or without your ramble, and take it down whenever you like.

## Is he really working?

The work is real. The slacking is a joke.

- **Real:** the times, word counts, plans, guesses and verdicts on the tape. They come from a log that's written as each step finishes.
- **Joke:** the speech bubbles. A model writes them once the story's done, and each one has to belong to something in the log.
- **Also a joke:** the tea, the naps and the shaken fists. He has 27 of these.

<div align="center">
<img src="docs/moves.gif" width="840" alt="Eight of his moves side by side: hammering, drinking tea, dozing off, shaking his fist, listening, crying over a book, napping with a book on his face, and wiping off sweat">
</div>

## How it uses Fly.io

| Part | What it does |
| --- | --- |
| **Sprite** | Holds the site, the order book and every story. It sleeps between visitors. |
| **Automation** | Wakes the Sprite every half hour to look at the order book. If a story is due, he writes it. Then the Sprite goes back to sleep. |
| **Deepgram connector** | Turns the recording into words, umms included. |
| **Gemini connector** | Does the thinking. The biggest model writes, and smaller ones plan, judge and make the jokes. |

Connectors keep the API keys at Fly.io, so the app calls an address on the Sprite and never sees a key. There's an optional backup: if you give `deploy.sh` your own keys, they're kept in a private file on the Sprite and used only when a connector stops answering.

One thing I learned the hard way: the connector hangs up if nothing arrives for about two minutes, and a big model can think for longer than that before it writes a word. Asking for the answer as a stream, with the thinking included, keeps the line open.

It all runs on free model allowances, so he takes six stories a night. After that he's booked into the next one. If the allowance still runs out, the forge blows up, the fire goes out, and the Foreman tells you when the heat comes back. Your ramble waits safely in the pile.

## Run it yourself

You need Node 24 or newer. There's nothing to install to run it.

```bash
npm start
```

Then open http://localhost:4780. To let him hear and write, put a Deepgram key in `keys/deepgram_key.txt` and a Gemini key in `keys/google_key.txt`. That folder is ignored by git.

| Command | What it does |
| --- | --- |
| `npm test` | Runs the tests. They don't call any models. |
| `npm run night -- --now` | Writes every waiting order right away. |
| `npm run forge -- samples/ferry.txt` | Turns a text file into a story, without the site. |
| `./setup-fly.sh` | Installs Fly.io's tool and signs you in. |
| `./deploy.sh` | Builds it, tests it on your Sprite, and switches it on. It also leaves a private link in `keys/desk_link.txt`, for taking a story off the shelf. |

## Where things are

- `forge/`: the agent. `night.js` is the whole night from top to bottom, and `prompts.js` is everything he and the Foreman are told.
- `server/`: the site, the order book, the night shift and the shelf.
- `web/`: the pages. The workshop is drawn square by square in code, without a framework.
- `shelf/`: the stories anyone can read. *Under-Tens Go Free* was a trial run where Claude played both parts, and its page says so.
- `samples/`: rambles to test with.

## Visitor analytics

Open the private link in `keys/desk_link.txt` to see traffic and activity. Keep the link secret. The server stores 90 days of events in `DATA_DIR/analytics.sqlite` and keeps cumulative page and cookie counts. A first-party cookie distinguishes browsers for 90 days. Do Not Track and Global Privacy Control disable visitor tracking. The dashboard can still count service errors and order or transcription totals without a visitor ID.

Events contain a hashed browser ID, UTC timestamp, broad browser and device categories, selected referral sites and activity labels. Analytics excludes raw IPs, ticket links, recordings and story text. Returning browsers visited on distinct UTC days. Reading time measures page visibility. The service records up to 300 events per minute and skips common bots. An external monitor is needed to measure downtime while the server is offline.

## Credits

Smooth scrolling is [Lenis](https://github.com/darkroomengineering/lenis) (MIT). The origin story plays in [Video.js](https://videojs.org) (Apache 2.0), and its voices are Deepgram's. The film itself isn't in this repository, so [watch it on the site](https://ramblesmith-car3r.sprites.app/#origin). The fonts are [Geist and Geist Pixel](https://vercel.com/font) (Open Font License).

Two projects of mine led here. Kioku, a tool for remembering a story's details, gave me the idea, though none of its code is in here. The pixel night look comes from Skill Vault, which I made earlier the same week.

The rest, including the smith, the Foreman, the artwork and the design, is © 2026 Anshul. All rights reserved. It's here to read, so please don't reuse it without asking.
