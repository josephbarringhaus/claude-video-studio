<p align="center">
  <img src="docs/images/banner.png" alt="Claude Video Studio: plan, edit, cut, and animate your videos" width="100%">
</p>

<p align="center">
  <b>A one-screen editing suite for planning a video with your team and Claude.</b><br>
  Your footage plays with every planned overlay drawn on top, so you can retime, comment and hand off before anyone animates or cuts anything.
</p>

<p align="center">
  <a href="#the-video-we-made-with-it">Example</a> &nbsp;|&nbsp;
  <a href="#quick-start">Quick start</a> &nbsp;|&nbsp;
  <a href="#dependencies">Dependencies</a> &nbsp;|&nbsp;
  <a href="#what-claude-asks-you">What Claude asks</a> &nbsp;|&nbsp;
  <a href="#what-you-get">What you get</a> &nbsp;|&nbsp;
  <a href="#the-prompt">The prompt</a>
</p>

<br>

## The video we made with it

<a href="https://www.youtube.com/watch?v=3Df0nZ2ACUc"><img src="docs/images/video.jpg" alt="Watch the Maze launch video on YouTube" width="100%"></a>

We storyboarded the [Maze launch video](https://www.youtube.com/watch?v=3Df0nZ2ACUc) this way: every overlay on the real timeline, product screens built from our own UI, and notes from the whole team in one place that Claude could work through for us.

> Claude got us most of the way there, but we still employ a great team of video editors and animators to take it that last 10%. Once we had the video mostly how we wanted it, we handed our video editor and animator a working cut and an exact list of what we still didn't love. We also had Claude create every artboard in Figma, so they could pick up where we left off.

## Quick start

1. **Copy the prompt** at the bottom of this page (hover over the block and click the copy icon).
2. **Paste it into Claude**, in Claude Code or in the Claude app with artifacts turned on.
3. **Answer its questions.** Claude preps your footage, builds the storyboard, drafts the first overlays and gives you a link.

## Dependencies

- [Claude Code](https://claude.com/claude-code), or the [Claude app](https://claude.ai) with artifacts turned on
- [ffmpeg](https://ffmpeg.org)
- [faster-whisper](https://github.com/SYSTRAN/faster-whisper) or [whisper.cpp](https://github.com/ggml-org/whisper.cpp), if you don't already have a transcript

For product screens, have at least one of these ready:

- **Screenshots:** a folder of them, or attach them in the chat
- **Figma:** the Figma MCP connector connected in [your Claude connectors](https://claude.ai/customize/connectors), plus links to the frames
- **Your code:** a GitHub link or a local folder with the app. For a private repo, Claude needs access (for example the [GitHub CLI](https://cli.github.com) signed in, or a local clone)

<br>

<img src="docs/images/how-it-works.png" alt="How it works: interview, media, build, draft, iterate" width="100%">

## What Claude asks you

| | Question | Why it matters |
|:-:|---|---|
| 1 | **Clips to stitch, or one long take to cut down?** | You work on one video at a time. Clips get joined in order; a long take gets trimmed. |
| 2 | **Where are the files?** | A local path, Drive, Dropbox or a URL, plus any transcript you already have. |
| 3 | **Who's on camera?** | Labels the placement where graphics sit around them. |
| 4 | **What's your website?** | Claude borrows your brand (colors, fonts, logo) so the studio and the overlays look like yours. |
| 5 | **Will there be animation?** | If yes, you share 2 to 4 example videos and Claude writes a style sheet from them. |
| 6 | **Will there be product imagery?** | Screenshots, Figma frames through the Figma MCP, or your code (Claude renders the real screens). Any mix works, and nothing is invented. |
| 7 | **Who else gets notes?** | Videographer and Animator by default. Each gets a color and an exportable cue sheet. |
| 8 | **How should cuts and transitions work?** | In your own words. Claude writes it into `STYLE.md` and follows it everywhere. |
| 9 | **Is there a plan already?** | A script or shot list. If not, Claude drafts one from the transcript. |

<br>

<img src="docs/images/clips-or-take.png" alt="Several clips are stitched into one timeline; one long take gets trims that playback skips" width="100%">

## What you get

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/images/notes.png" alt="A note for the video agency showing on the video at its moment">
<p><b>Notes for anyone.</b> Drop a note at the playhead for yourself, your editor, your animator or Claude. It shows on the video at that moment.</p>
</td>
<td width="50%" valign="top">
<img src="docs/images/product-ui.png" alt="A product screen playing as an overlay on the video">
<p><b>Real product screens.</b> Overlays come from your screenshots, your Figma files or your own code, timed to the words they go with.</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/images/reply.png" alt="A note for Claude with Claude's reply underneath">
<p><b>Send to Claude.</b> Claude makes the change and answers right on the note, so the whole back and forth stays in the storyboard.</p>
</td>
<td width="50%" valign="top">
<img src="docs/images/export.png" alt="The export dialog with a cue sheet for the videographer">
<p><b>Hand-offs in one click.</b> Export each person's notes with the time, what's on screen and the line being said.</p>
</td>
</tr>
</table>

## What's in this folder

```
README.md        this page, with the prompt
template/        a working example storyboard with sample footage
docs/images/     the pictures on this page
```

The template is an earlier example build, so it doesn't follow every line of the prompt (it has no Clips lane, for one). You don't need it: Claude builds yours from scratch around your footage, from the prompt, not by copying the template.

## The prompt

Copy everything in the block below and paste it into Claude.

````text
I want you to build me a video storyboard: a one-screen editing suite that plays my video with every planned overlay drawn on top of it, so my team and I can plan, retime and comment on the edit before anyone animates or cuts anything. You'll build it, set it up with my footage, and keep working on it from the notes we leave on the timeline.

## Step 1: interview me first

Ask these one at a time, in plain language, and wait for each answer. Skip any I've already answered.

1. **Clips to stitch, or one long take to cut down?** The storyboard works on one video at a time. Ask whether I'm giving you several clips that need to be stitched together into that video, or one full take that needs to be cut down. If clips, ask what order they go in (file names are fine) and whether any should be trimmed. If one take, ask roughly how long the finished video should be.
2. **Where are the files?** A path on my computer, a Google Drive or Dropbox link, or a URL. Ask whether I already have a transcript or captions file. If not, you'll make one.
3. **Who or what is on camera?** A name for the subject (for example "Priya" or "the host"). It labels the placement where graphics sit around them.
4. **What's your website?** Ask for the link to my company's site. You'll borrow its brand (colors, fonts, logo, corner style) so the studio and the overlays look like they belong to us. If I have a design system, brand guide or Figma library, ask for that too, since it beats guessing from the site. If I have no site, ask for two colors and a font I like.
5. **Will there be animation?** If yes, ask me for 2 to 4 example videos or links in the animation style I'm going for. Study them before you build anything (step 3 says how).
6. **Will there be product imagery?** If yes, ask which of these I can share. Any mix is fine:
   - **Screenshots:** ask me to attach them or give you a folder path.
   - **Figma:** ask for links to the frames, and ask me to connect the Figma MCP connector so you can pull frames and exports directly. If it isn't connected, tell me how to connect it and wait, or take exported PNGs instead.
   - **The code:** ask for a GitHub link or a local folder. You'll run the app or its component previews and capture the real screens. If the repo is private and you can't reach it, ask me to sign in to the GitHub CLI or clone it locally for you.
   Never invent product screens. If I have none of these, use clearly marked placeholders.
7. **Who else gets notes?** By default that's a Videographer and an Animator; ask whether I want anyone else (an agency, a reviewer). Each gets its own note color, and I can export their notes as a cue sheet. I always get "Internal" notes, and there's always a "Claude" note type for changes you should make.
8. **How should cuts and transitions work?** Ask me to describe it in my own words: what happens to the shot when a graphic or product screen comes on (does the video stay still, punch in, slide the person over, or hard cut to full screen), how overlays come in and leave (fade, slide, hard cut), whether captions are burned in and where they sit, and anything I never want. If I have an example video whose editing I like, ask for it and study it the same way as the animation references. If I don't know yet, use the defaults in step 3 and tell me what they are. Write my answer into `STYLE.md` under "Edit rules" and follow it everywhere.
9. **Is there a plan already?** A script, shot list or list of overlays I want. If not, you'll draft a starting storyboard from the transcript.

Then tell me in a few lines what you'll build and with which files, and start.

## Step 2: prepare the media

- **Make one web proxy** with ffmpeg: H.264 MP4, 720p, AAC audio, `-movflags +faststart`, small enough to load fast (aim for under 30 MB; lower the bitrate for long videos). If I gave you clips, apply any trims I asked for and stitch them in my order into that one proxy (re-encode so mismatched clips join cleanly), and save where each clip starts and ends in `media/clips.json` as `[{ "name": "intro.mov", "s": 0.0, "e": 12.4 }]`. If I gave you one long take, the proxy is the whole take. Keep my originals untouched.
- **Make a word-timed transcript** if I don't have one. Use Whisper (faster-whisper or whisper.cpp are fine) with word timestamps. Save it as `transcript/main.json` in this shape:
  `{ "words": [{ "w": "Hello", "s": 0.00, "e": 0.32 }], "captions": [{ "s": 0.00, "e": 1.44, "text": "Hello and welcome" }] }`
  Group words into captions of about 6 words or 1.6 seconds, breaking at punctuation. Fix obvious misspellings of names and product terms, and ask me about any you're unsure of.
- **Product imagery:** save screens as WebP or PNG under `media/ui/`. From a repo, run the app or its component previews and capture real screens at 16:10. From Figma, export the frames at 2x. Name files by what they show.
- **Brand:** open my website (and any design system or brand guide I gave you) and pull the real values: background and surface colors, text colors, the one or two accent colors, the font families (and whether they load from Google Fonts or the site itself), the logo as SVG or PNG, corner radius, and how borders and buttons look. Read them from the site's CSS (its custom properties, `@font-face` rules, and the computed styles of the body, headings and main button), not by guessing from a picture. If the logo is an inline SVG, save it with an explicit fill that reads on a dark background (usually the light version). Close or decline any cookie banner (never accept it), then take a screenshot of the homepage and use it to check the values. Write these into `STYLE.md` under "Brand" with the actual hex values and font names, and save the logo in `media/brand/`. Show me the Brand section before you build. If a font is licensed and not on Google Fonts, name the closest free match and use it.
- **Animation references:** pull 6 to 10 frames from each example (ffmpeg at a few timestamps), look at them, and write a short style sheet in `STYLE.md`: palette, type, motion (easing, speed, how things enter and leave), density, and what to avoid. Show it to me before building animated scenes, and follow it after. If I gave fewer than two examples, or the frames don't show enough motion to go on, say so and ask for more; until then, write sensible defaults and mark them as defaults in `STYLE.md`.

## Step 3: build the storyboard

Build it as a static web page with no build step: `index.html`, `storyboard.config.js` (video, subject name, brand colors and fonts, note audiences), `storyboard.js` (the editor), `scenes.js` and `scenes.css` (the overlay animations), `seed/overlays.json` (the starting storyboard), plus `media/` and `transcript/`. If you can publish a Claude artifact, publish it there and give me the link. Otherwise serve the folder over http with a server that supports byte ranges, or the video won't seek (`python3 -m http.server` doesn't; `npx http-server` does, or write a short Python server with Range support), and open it there. Don't open it as a file: browsers block loading the transcript and seed from `file://`.

### Look
It should look like a modern, well-made tool from my company, not a generic template. Use the Brand section of `STYLE.md` everywhere:
- **The editor:** keep it dark so the video reads well, but take the dark tones from my brand (its darkest color, or a near-black tinted toward my accent), use my fonts for the interface, use my button color for the primary button, and use my brightest accent that reads on dark for thin marks (playhead, selection, focus). Match my site's corner style (square if my site is square) and border style: use the button radius for controls, a small step up for panels, and pills only where my site uses them (tags, chips).
- **The overlays:** default title cards, callouts, name cards and stats use my brand's colors, fonts and logo, unless the animation style sheet says otherwise. Pick one or two signature details from my site (a chip style, a background texture, a headline treatment) and use them in these default overlays, not on the editor's controls, so they look like my company and not just my colors.
- **Restraint:** thin 1 px borders, no drop shadows on panels, no gradients or glows on controls, no emoji. One accent does most of the work; note audiences get their own colors, kept muted so they don't fight the video. Note colors and type colors must be clearly different from each other and from the accent. If my brand is one hue, give Claude notes a different hue.
- **Type:** a clear scale (about 13 to 14 px for UI text, 11 px uppercase for lane labels, mono only for timecodes), and nothing smaller than 11 px.
- **Check it:** after the first build, take a screenshot of the editor next to my homepage and compare. If they don't feel like the same company, fix the editor before showing me.

### Layout
One screen, dark, like any video editor. Top bar: title, a save status, "Export notes" and "How to use". There is one video, so no switcher. Main row: a 16:9 stage on the left and an inspector panel (about 320 px) on the right. Under that, a transport row (play, timecode `m:ss.s / m:ss.s`, a captions toggle, "+ Overlay", "+ Note", a zoom slider). At the bottom, a full-width timeline with five lanes: a ruler, Clips, Overlays, Notes, Captions. Under 860 px wide, stack everything in one column. Captions are a toggle, shown bottom center over the video and not burned in, unless I said otherwise in step 1. Add `[hidden] { display: none !important; }` so hidden controls really hide, and keep captions and note stickies above overlay backdrops.

### Data
One collection of documents, each an overlay, a note or a trim:
- overlay: `{ id, kind: "overlay", start, end, what, where, title, scene, props, opacity, note, audience, hidden }`
- note: `{ id, kind: "note", start, note, audience, images, sent, done, reply }`
- trim: `{ id, kind: "trim", start, end, note }`, a stretch of the video to cut out

Store keys, show labels: `what` is `product | animation | video | graphic`, `where` is `around | right | faded | full`, `shot` is `still | cut-in`, and `audience` is the key of a person from step 1 (`internal`, `claude`, `videographer`, `animator`, plus any I added).

An overlay also has a `shot`: "Stays still" (the default) or "Cut in".

`what` is one of Product UI, Animation, Video, Graphic (each its own color). `where` is one of the placements below. These are the defaults; where my edit rules from step 1 say otherwise, follow my edit rules.
- **Around the subject:** pieces placed on the full frame around the person on camera.
- **Right side:** a panel on the right, over a soft dark shade. The video itself doesn't move, zoom or slide unless that overlay is set to Cut in (below), so there is never an empty strip at the edge of the frame. When panels stack, widen the right column and split it so earlier panels keep their slot as later ones arrive.
- **Full screen faded:** a dark backdrop at the overlay's opacity (a slider, 30 to 100%) with the content centered.
- **Full screen:** an opaque backdrop.

**Cut in** is opt-in, per overlay, never automatic. When I ask you to cut in on a shot (for example between two sections), set that overlay's `shot` to `"cut-in"` (the default is `"still"`): while it plays, the video hard cuts to a tighter framing (scale about 1.25, or about 1.3 and shifted left about 12% when the overlay sits on the right), then cuts back when it ends. Scale it enough that no empty edge ever shows. Include one example overlay in the starting storyboard that uses it, even if my edit rules say to keep the video still: a callout card at a pause between two sections that says "You could ask Claude to also cut in between shots like this with an overlay." Tell me it's there to show the option, and delete it whenever I ask.

Overlays fade in and out over 0.25 s. Back-to-back overlays in the same spot (gap under about 0.45 s) are one continuous shot: the backdrop and any cut-in hold and only the content crossfades. A full-screen overlay followed straight away by a right-side one hands over under cover: the shade comes up behind the backdrop, then the backdrop lifts as the panel arrives.

### Scenes
Each overlay names a `scene` from `window.SCENES` and passes settings in `props`. A scene is `{ kind, label, aspect or free, build(root, { where, props, title }), update(state, t, dur, { where, props }) }`. `build` makes the DOM once. `update` sets it for local time `t` from the video clock. No timers or CSS animations that run on their own, so scrubbing always shows the right frame. Size everything in container units so scenes scale with the stage. Each scene draws for exactly one `kind` (one of the `what` keys). If someone changes an overlay's type, its scene no longer matches; build a scene of the new type for it when asked. Settings in `props` are yours to set: people ask for changes in notes, and the inspector shows only the scene's name. An overlay with no scene, or whose scene doesn't match its type, shows a striped placeholder with the type, the title and its note, so the plan is readable before anything is animated.

Start with a title card (name and role), a callout card (a short line of text), a product screenshot in a window with a slow push-in (if the screenshot already shows window chrome, show it bare instead of framing it twice, and fit screenshots at their own aspect: never crop product UI) and an optional highlight box, a product click-through (frames in order, crossfading), kinetic text (words landing one at a time) and a stat count-up. Then build the scenes my storyboard needs, in the style sheet's style, from real product imagery.

### Timeline and editing
- Click or drag on the ruler or an empty lane to scrub. Click a caption to jump to it.
- The Clips lane shows each stitched clip as a labeled block from `media/clips.json`, so everyone can see where one clip ends and the next begins. For a single long take it shows one block.
- Trims sit in the Clips lane as red hatched ranges. Drag on the Clips lane to mark one (or press X to trim from the playhead), drag its edges to adjust, and give it a note saying why. Playback skips trimmed stretches, with a "Play trims" toggle to hear them again. The timecode shows both the source time and the running length after trims, so for a long take I can see when it reaches the length I asked for. When I ask you to cut it down, propose trims from the transcript (false starts, repeats, long pauses, off-topic stretches) and tell me what each one removes.
- Overlay blocks stack into as many rows as they need. Drag a block to move it, drag its edges to retime it (snap to 0.1 s, minimum 0.3 s). While dragging, show the frame at the edge being moved.
- Placeholder blocks are striped. Hidden overlays look struck through and don't play.
- Note pins sit in the Notes lane, colored by audience, with a letter (C for Claude, the first letter for others) or a check mark once done. They can be dragged too.
- The playhead follows playback and the timeline scrolls with it when zoomed.

### Inspector
- Nothing selected: a list of open notes, with time, audience and text. Click one to jump there.
- An overlay: title, What, Where, Shot (Stays still or Cut in), the scene's name (or "Placeholder: leave a note for Claude saying what this should show"), opacity for faded overlays, Start and End with "Now" buttons, its own note with an audience switch, and buttons for Hide on video, Split in 2, Split in 3, Duplicate and Delete (Delete asks once to confirm).
- A note: the audience switch, the note text, attached images (upload or paste, shown as thumbnails), the time, Delete.
- A trim: Start and End with "Now" buttons, its note, the words it removes (from the transcript), Delete.

### Notes
Notes land at the playhead. While a note's moment plays, it shows as a small sticky on the stage, colored by audience and tagged "For the videographer", "For the animator", "For Claude" or "Internal". Default colors: Internal amber `#ffc46b`, Claude the accent color (a different hue if my brand is one hue), Videographer lavender `#a99bff`, Animator green `#7fe3a8`; pick distinct ones for anyone I add.

A Claude note has a send button whenever the page can post comments. When a Claude session is listening (the artifact's comments say "available"), it reads "Send to Claude" and sends the note straight to Claude. The comment is only the delivery: Claude answers inside the storyboard, never in the comment thread (see step 5). When no session is listening, it reads "Post for Claude" and posts the note as a plain page comment, so it's waiting for you next time. Never hide the button just because no session is listening: that leaves people with no way to send. Either way the note carries its context: the time, the note's id, and every overlay on screen at that moment with its title, id, type and placement. Where the page can't post comments at all (a local file), the note stays on the timeline and you read it the next time you open the storyboard.

In a Claude artifact these come from `await claude.use(name)`, which resolves `null` where a capability isn't available (design for that): `db` (`collection("overlays").onSnapshot(...)`, `doc("overlays/<id>").set(...)` and `.delete()`), `comments` (`canSendToClaude()`, `anchorFor(element)`, `sendToClaude({ anchor, text })`, and `create({ anchor, text })` for the plain-comment fallback), `assets` (`upload(file)` returns an id, served at `/_blob/<id>`) and `user` (`id()`, `isOwner()`). Read the artifact runtime's own docs for the details if you have them.

If you publish it as a Claude artifact, turn on these capabilities for it, or saving, sending to Claude and images on notes won't work: the database (shared storyboard), comments (Send to Claude), assets (images on notes) and user (who wrote each note). Load the starting storyboard into the database after publishing, so it opens with it. Then test Send to Claude once with me before calling it done: I send a note, and you confirm you received it.

### Export notes
An "Export notes" button in the top bar opens a dialog. Pick who the notes are for (each person from step 1, or Everyone) and it shows a cue sheet of their open notes, overlay notes included, in time order. The Videographer's sheet (and Everyone) starts with the edit list: the clips in order and every trim, with source in and out times and its note. Each entry has the time, what's on screen (overlay title, type, placement, and whether it cuts in), the spoken line at that moment from the transcript, and the note. Buttons: Copy (plain text, ready to paste into an email or doc) and Copy as CSV (for a spreadsheet). If I ask for a richer hand-off, build a storyboard PDF with a few stills per beat, the spoken line and that person's notes.

### Saving
If the page is hosted somewhere with a shared database (for example a Claude artifact with its database on), save every change there so the whole team sees the same storyboard live. Queue writes per document so fast edits don't race. Otherwise keep it in the browser's localStorage and say "Saved in this browser". An empty storyboard offers a "Load the starting storyboard" button that loads `seed/overlays.json`.

### Keyboard
Space plays and pauses. Escape closes the export dialog. Left and right arrows seek 1 s (Shift for 0.1 s). N adds a note, C adds a note for Claude, O adds an overlay, X starts a trim at the playhead, H hides or shows the selected overlay, Escape deselects.

### First visit
A short guide dims the page and spotlights the timeline, the Clips lane and the "+ Note" button, with one tip each and a list of the note audiences and their colors. It shows once per person and reopens from "How to use".

### For you
Expose `window.storyboard` with `list`, `get`, `save`, `remove`, `select`, `seek`, `play`, `pause`, `split`, `duplicate`, `addOverlay`, `addNote`, `addTrim`, `reply` (writes your answer onto a note and marks it done) and `state`, so you can read and change the storyboard from a script.

## Step 4: the starting storyboard

Draft `seed/overlays.json` from the transcript and my plan: a title card in the first seconds, then overlays on the lines that name something worth showing (a product moment, a number, a claim, a story beat). Give every overlay a short title and a note saying what it should show. Use real scenes where you have the material and placeholders where you don't. Leave breathing room: not every line needs an overlay. If I gave you one long take, also draft trims that bring it close to the length I asked for, and list them for me before I review the overlays.

## Step 5: working from notes

When I ask you to go through the storyboard, read the open notes for Claude, make each change (retime, rewrite, build or restyle a scene), then mark the note done with a short line saying what you changed.

**Reply in the storyboard, not in comments.** Your answer to a note always goes on the note itself: write it into the note's `reply` field and set `done`, so it shows under the note in the inspector and the pin gets its check mark. This holds for notes sent to you through Send to Claude too. The comment thread is only how the note reached you, so don't answer there. If your tools require a reply in the thread, keep it to one line that points back to the note (for example "Done, see the note at 0:26"). Show `reply` under the note in the inspector, and include it in Export notes. Leave notes for other people alone. Ask me before deleting anything you didn't create. After each round, tell me in a few lines what changed and what still needs my call.
````

## License

The prompt and the template code are MIT licensed (see [LICENSE](LICENSE)). The screenshots and sample media are here to show how the studio works and are not covered by the license.
