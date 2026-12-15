# Setup landing pages: draft copy

Draft copy for the twelve setup pages, in `setups.yml` order. Each page is one YAML block that can be pasted under its card. `source` paths are relative to the DaylightStation repo and are for review only, not for publishing. Changed card bullets are listed per page under `bullets` with a comment saying why; where `bullets` is absent, the existing ones stand.

Checked against the DaylightStation repo on 2026-12-15 (README, `__docs/guides`, `__docs/reference`, and the code cited).

## Your home

### solo

```yaml
- id: solo
  summary: One person, one server, and the parts of the day you care about.
  blocks:
    - heading: Log a meal four ways
      body: >-
        Open Health on your phone and type, speak, photograph or scan a barcode.
        Every capture lands in the same day log, next to your calorie budget and your weight.
      icon: salad
      source: __docs/reference/health/README.md
    - heading: See the day in one place
      body: >-
        Life shows a date as a single log. Calendar events, finished tasks, workouts, meals
        and journal entries sit together, pulled from the sources you connect.
      icon: timeline
      source: __docs/reference/life/user-journey.md; __capabilities/lifelog/server/adapters/extractors/index.mjs
    - heading: Your library on any screen
      body: >-
        Media browses the libraries you already keep in Plex, Audiobookshelf, Komga and Immich.
        Play a title in the browser, or send it to the TV.
      icon: movie
      source: __docs/reference/media/integration.md; __docs/reference/media/README.md
    - heading: A paper made for you
      body: >-
        Pick the outlets and topics you follow. The server composes an edition on a schedule,
        with your calendar and the forecast. Read it on screen, or print it on a receipt printer.
      icon: news
      source: __docs/reference/newsreporter/newsreporter-framework.md; __docs/reference/feed/README.md
  start: >-
    With a phone or laptop and the server running, you get the food log, the day log,
    your media libraries in a browser and the morning edition on screen. A scale, a printer
    or a TV can come later, one at a time.
  related: [lifeloggers, media, selfhosters]
```

### housemates

```yaml
- id: housemates
  summary: A shared home without a shared account at a tech company.
  bullets:
    # Changed: Finance is role-gated, so "everyone can see" is only true if every member has a role that includes it.
    - A shared calendar and task list, plus one household budget for the members you give access.
    # Changed: per-person media history was not confirmed in the code; food, workouts and journal are per person.
    - Each person keeps their own food log, workouts and journal on the same server.
  blocks:
    - heading: One budget, more than one viewer
      body: >-
        Finance reads transactions from a Buxfer account and shows what is left for the month
        and how many days it has to last. Any member whose role includes Finance can open it
        from their own phone.
      icon: wallet
      source: __app_modules/money/finance/server/api/finance.mjs; __backend/src/3_applications/auth/defaultAuthenticationConfiguration.mjs; __docs/reference/finance/day-to-day-rebalance.md
    - heading: Each person has a profile
      body: >-
        Every member gets a user folder on the server and signs in once per browser.
        Food logs, workouts, journal entries and connected accounts belong to the person,
        not to the household.
      icon: user-circle
      source: __docs/reference/core/configuration.md; __backend/src/4_api/v1/routers/auth.mjs
    - heading: The week on a shared screen
      body: >-
        A wall tablet or an e-paper panel can show the calendar, the task list and the weather.
        The layout is a config file on your server.
      icon: calendar-week
      source: __docs/reference/screen-configs.md; __docs/reference/eink/panel-system.md
    - heading: See what the house is doing
      body: >-
        If you run Home Assistant, Home shows today's power use, which lights are on and
        which doors are open. Turn off a room's lights from the same page.
      icon: home
      source: __docs/reference/home/README.md
  start: >-
    With phones and one server, each person gets their own logs and sign-in, and the people
    you choose can open the budget. Shared screens and smart-home radios are add-ons.
  related: [solo, automation, selfhosters]
```

### families

```yaml
- id: families
  summary: House rules the house itself can keep.
  bullets:
    # Changed: no chore tracking was found in the code. School and piano practice are tracked per child.
    - Schoolwork and piano practice tracked per child, from a phone or tablet.
    # Changed: game time is bought with earned coins; a parent's fingerprint is required for fitness games on Sundays, not for every unlock.
    - Game time earned with coins for schoolwork, practice and exercise, by rules you set.
    - Stories, music and shows on the TV or a bedside speaker, from your own library.
  blocks:
    - heading: A daily agenda per child
      body: >-
        School gives each child a list of today's work on a tablet or laptop. A parent assigns
        work and reviews results from the teacher console.
      icon: checklist
      source: __docs/reference/school/agenda-and-completion.md; __docs/reference/school/teacher.md
    - heading: Coins for work done
      body: >-
        Kids earn household coins for schoolwork, piano lessons and fitness goals. They spend
        them on prepaid game time, and the arcade draws that time down as they play.
      icon: coin
      source: __docs/reference/economy/economy.md; __docs/reference/economy/market.md; __docs/reference/gaming/arcade-game-sessions.md
    - heading: Games that check first
      body: >-
        The piano games and the cycling games ask School whether the child finished today's work.
        If the answer is no, or the server cannot tell, the game stays closed.
      icon: lock-open
      source: __docs/reference/state-gates/README.md; __docs/reference/school/completion-and-rewards.md
    - heading: A fingerprint for approvals
      body: >-
        A USB fingerprint reader in the gym confirms who is spending coins. On Sundays,
        fitness games open only with a parent's fingerprint.
      icon: fingerprint
      source: __docs/reference/fitness/fingerprint-unlock.md; __docs/reference/fitness/sunday-game-access.md; __docs/reference/economy/market.md
    - heading: Stories without a screen
      body: >-
        A small audio hub plays bedtime audio to a Bluetooth speaker in a child's room.
        A corded phone can dial a number to start a song or a story.
      icon: moon
      source: _extensions/playback-hub/README.md; __backend/src/1_adapters/hardware/phone-dial/PhoneDialAdapter.mjs; __docs/reference/trigger/schema.md
  start: >-
    With a tablet or laptop and the server, a family gets School: assignments per child,
    practice activities and a place for a parent to review results. Coins, game rules and
    the fingerprint reader build on that record.
  related: [homeschoolers, music, gamers]
```

### homeschoolers

```yaml
- id: homeschoolers
  summary: A school day that runs, grades and records itself.
  blocks:
    - heading: Enroll, assign, review
      body: >-
        Enroll each student in courses and programs. Their agenda fills with the day's work,
        and the teacher console shows what was finished and how it went.
      icon: school
      source: __docs/reference/school/enrollment.md; __docs/reference/school/agenda-and-completion.md; __docs/reference/school/teacher.md
    - heading: Flashcards that come back
      body: >-
        Decks are YAML files you write. Students sort cards into three piles, a short quiz
        checks the round, and mastered cards return at widening gaps.
      icon: cards
      source: __docs/reference/school/flashcards.md; __docs/reference/school/card-ladder.md
    - heading: A language in sentences
      body: >-
        Sentence Ladder takes a sentence through four study days. Students shadow it,
        write it from dictation, record themselves and interpret it back. You supply the corpus and audio.
      icon: language
      source: __docs/reference/school/sentence-ladder.md
    - heading: Paper quizzes, graded on scan
      body: >-
        Print a quiz, have the student fill in a bubble card and feed it to an optical mark reader.
        The score goes into School, and a receipt printer can print the result.
      icon: list-check
      source: __docs/reference/omr/README.md; __docs/reference/school/print-documents.md
    - heading: Tap a card to sign in
      body: >-
        An NFC card tells the school desk which student sat down. Their agenda opens
        without a password.
      icon: id-badge-2
      source: README.md (Screens, devices, and paper); __docs/runbooks/school/README.md
  start: >-
    With any tablet or laptop, you get enrollment, daily agendas, flashcards, language practice
    and the teacher console. The reader, the NFC cards and the printers add paper to the same record.
  related: [families, learners, music]
```

### learners

```yaml
- id: learners
  summary: Steady practice, with the record kept for you.
  bullets:
    # Changed: School was confirmed on tablets and laptops; a phone-sized layout was not confirmed.
    - Flashcards and spaced language practice on a tablet or laptop.
    - Piano lessons and sheet music that hear what you play over MIDI.
  blocks:
    - heading: Flashcards on a spacing schedule
      body: >-
        Write a deck as a YAML file, or load a vocabulary package. Sort each card as you study.
        A quiz at the end of the round decides what counts as learned, and learned cards return later.
      icon: cards
      source: __docs/reference/school/flashcards.md; __docs/reference/school/card-ladder.md
    - heading: Whole sentences, four ways
      body: >-
        Sentence Ladder meets each sentence on four different days. You shadow it, take it as dictation,
        record yourself saying it and interpret it. The spacing is the method, and nothing is graded.
      icon: language
      source: __docs/reference/school/sentence-ladder.md
    - heading: Sheet music that follows you
      body: >-
        With a MIDI keyboard connected, the piano screen shows the score and tracks the notes you play.
        Exercises and video courses pick up at your next step.
      icon: piano
      source: __docs/reference/piano/sheet-music-player.md; __docs/reference/piano/exercise-bank.md; __docs/reference/piano/README.md
    - heading: A record you can read
      body: >-
        Every session and result is written to files on your server. School's progress views
        read from those files, and so can you.
      icon: report-analytics
      source: __docs/reference/school/progress-and-reporting.md; __docs/reference/core/configuration.md
  start: >-
    With a tablet or laptop, you enroll yourself in School and get flashcards, Sentence Ladder
    and a daily agenda. Piano practice needs a keyboard with MIDI and a screen above the keys.
  related: [music, homeschoolers, lifeloggers]
```

### selfhosters

```yaml
- id: selfhosters
  summary: Connect what you've already set up.
  blocks:
    - heading: One more container
      body: >-
        The server image runs under Docker Compose beside your current stack. Point it at a data
        folder and a media folder, then open the admin pages on port 3111.
      icon: brand-docker
      source: __docs/runbooks/installation.md; tools/docker/compose.yaml; README.md (Run it)
    - heading: Your services, one front end
      body: >-
        Adapters read Plex, Immich, Audiobookshelf, Komga, FreshRSS and Home Assistant.
        Their content shows up in Media, Feed and Home, and can play on any configured screen.
      icon: plug-connected
      source: __docs/reference/media/integration.md; __docs/reference/feed/reader-system.md; __docs/reference/home/README.md
    - heading: Configuration in YAML
      body: >-
        Households, users, screens and schedules are YAML files in the data folder.
        The admin pages edit the same files, and some settings, such as service credentials, still go in by hand.
      icon: file-text
      source: __docs/reference/core/configuration.md; __docs/configuration/starter/README.md
    - heading: Rules across services
      body: >-
        One part of the system can report a fact and another can act on it. A finished school day
        can open a game, and a doorbell trigger from Home Assistant can put a camera on the TV.
      icon: toggle-right
      source: __docs/reference/state-gates/README.md; __docs/runbooks/media-show-briefly-doorbell.md
    - heading: Secrets kept apart
      body: >-
        Credentials are scoped to the system, the household or one user. Store them in encrypted files
        or in a self-hosted Infisical project.
      icon: key
      source: __docs/reference/core/configuration.md
  start: >-
    With your existing server and a browser, you get the admin pages and a front end over
    the services you connect. Nothing else has to be bought to try it.
  related: [media, automation, solo]
```

## Your interests

### lifeloggers

```yaml
- id: lifeloggers
  summary: A record of your days that stays in your own files.
  bullets:
    - Journal entries, voice memos, calendar and where you went, on one timeline.
    # Changed: no sleep data source was found in the code. "Ready to query" replaced with what is true: plain files.
    - Meals, workouts and weight in the same place, kept as plain files you can read.
  blocks:
    - heading: One log per date
      body: >-
        Open a date in Life. Calendar events, finished tasks, workouts, meals, music you played
        and code you pushed appear in one list, each from a source you connected.
      icon: timeline
      source: __docs/reference/life/user-journey.md; __capabilities/lifelog/server/adapters/extractors/index.mjs
    - heading: Speak a journal entry
      body: >-
        Record a voice memo in the Android companion, or send one to the journal bot on Telegram.
        The transcript is filed under the day you said it.
      icon: microphone
      source: __docs/reference/android/phone.md; __docs/reference/journalist/journalist-domain.md
    - heading: Where you went
      body: >-
        OwnTracks on your phone reports location to GeoPulse, running on your own server.
        Life reads the routes and stops and draws the day's map.
      icon: map-pin
      source: __docs/reference/integrations/location.md; __docs/reference/life/life-domain-architecture.md
    - heading: Meals and weight, measured
      body: >-
        Health keeps the food log and reads weight from a Withings scale. A kitchen scale
        and a barcode scanner on one ESP32 relay can log a weighed portion.
      icon: scale
      source: __docs/reference/health/README.md; _extensions/kitchen-relay/README.md
    - heading: Imports that run overnight
      body: >-
        Scheduled jobs pull history from Strava, Last.fm, Letterboxd, Goodreads, GitHub and others.
        If a source stops syncing, the server can send a notification.
      icon: refresh
      source: __docs/reference/admin/scheduler.md; __docs/reference/harvesters/health-and-reconnect.md
  start: >-
    With a phone and the server, you get the food log, the journal, and a day log built from
    the accounts you connect. The location map needs a tracker on your phone and GeoPulse on your server.
  related: [fitness, solo, selfhosters]
```

### fitness

```yaml
- id: fitness
  summary: Training data that does something during the workout.
  bullets:
    # Changed: "from your watch" narrowed. Strava import is the confirmed path; setup is by file (see notes).
    - Workouts imported from Strava, logged alongside meals and weight.
    - Live heart-rate zones on a gym screen; your show pauses when you drop out of zone.
  blocks:
    - heading: Heart rate on the screen
      body: >-
        A chest strap or watch broadcasts over ANT+ or Bluetooth to a small receiver.
        The workout screen shows each person's heart rate and zone, live.
      icon: heart-rate-monitor
      source: __docs/reference/fitness/fitness-system-architecture.md; __docs/reference/fitness/ble-heart-rate.md
    - heading: Stay in zone to keep watching
      body: >-
        Set a target zone for a show or a workout video. If your heart rate stays below it,
        playback pauses, and it resumes when you are back in zone.
      icon: player-pause
      source: __docs/reference/fitness/governance-system-architecture.md
    - heading: Pedal to play
      body: >-
        A cadence sensor on the crank turns a stationary bike into a game controller.
        Pedal speed flies the glider in Skyline Glider.
      icon: bike
      source: __docs/reference/fitness/cycle-game.md; __docs/reference/fitness/skyline-glider.md
    - heading: Strava, both directions
      body: >-
        With your own Strava API credentials, the server imports your activities on a schedule.
        After a home session it can write the title and what you watched back to the Strava activity.
      icon: brand-strava
      source: __backend/src/1_adapters/harvester/fitness/StravaHarvester.mjs; __docs/reference/fitness/webhook-enrichment.md; __docs/runbooks/strava-webhook-setup.md
    - heading: The room responds
      body: >-
        Through Home Assistant, LED strips can show the current zone. A fan on a smart plug
        switches on when the effort and the room temperature are both high.
      icon: wind
      source: __docs/reference/fitness/ambience.md; __app_modules/wellness/fitness/server/adapters/GarageFanAdapter.mjs
  start: >-
    With a phone and the server, you get the food log, weight from a Withings scale and workouts
    imported from Strava, all on one day. Live heart rate needs a strap and a receiver.
  related: [lifeloggers, gamers, automation]
```

### media

```yaml
- id: media
  summary: Your library, playing where it makes sense.
  blocks:
    - heading: One front end, your libraries
      body: >-
        Media searches Plex, Audiobookshelf, Komga and Immich together. Play in the browser,
        or send a title to the TV and keep the phone as the remote.
      icon: movie
      source: __docs/reference/media/integration.md; __docs/reference/media/media-app.md
    - heading: Art when the TV is idle
      body: >-
        ArtMode shows framed paintings or an Immich album when nothing is playing.
        Start a show and the art steps aside, then returns when the TV goes idle.
      icon: photo
      source: __docs/reference/content/features/artmode.md
    - heading: Program the breaks
      body: >-
        Put a photo slideshow or a card you wrote between episodes. A sequence file says
        what plays in the break and how often.
      icon: stack-2
      source: __docs/reference/player/surround/sequences.md; __docs/reference/content/content-slideshows.md
    - heading: Tap a book to hear it
      body: >-
        Stick an NFC tag on a book and pair it with a recording. Tap the book on the reader
        and the recording starts on the TV.
      icon: nfc
      source: __docs/reference/school/reading-sessions.md; __docs/reference/media/triggers.md
    - heading: Audio in other rooms
      body: >-
        A small Linux box with Bluetooth adapters plays to paired speakers and headphones.
        Send an audiobook or a playlist to a room from your phone.
      icon: headphones
      source: _extensions/playback-hub/README.md
  start: >-
    With a browser and a library you already run, you get search and playback across your sources
    on a phone, tablet or laptop. Jellyfin is recognized in configuration, but its playback adapter is not built yet.
  related: [selfhosters, gamers, solo]
```

### music

```yaml
- id: music
  summary: Practice that listens.
  blocks:
    - heading: A screen above the keys
      body: >-
        A tablet mounted on the piano shows a live keyboard as you play. From one menu you open
        video courses, sheet music, exercises, a studio recorder and games.
      icon: piano
      source: __docs/reference/piano/README.md
    - heading: Scores that follow your notes
      body: >-
        The sheet music player reads MusicXML scores and tracks what you play over MIDI.
        A timed run is assessed for the notes you hit and when you hit them.
      icon: music
      source: __docs/reference/piano/sheet-music-player.md; __docs/reference/piano/performance-assessment.md
    - heading: Exercises with a next step
      body: >-
        The exercise bank includes Hanon and graded drills. The home screen resumes
        at your next required step.
      icon: checklist
      source: __docs/reference/piano/exercise-bank.md
    - heading: Record and replay a take
      body: >-
        Studio records the notes and pedal as MIDI and saves the take on your server.
        Play it back through the instrument itself.
      icon: player-record
      source: __docs/reference/piano/README.md; __docs/reference/piano/midi-architecture.md
    - heading: Games played with notes
      body: >-
        Chess, Connect Four and a falling-block game take their moves from the keys.
        They can stay closed until the day's practice is done.
      icon: chess
      source: __docs/reference/piano/piano-games.md; __docs/reference/piano/games-budget-gate.md
  start: >-
    This setup needs a keyboard with MIDI out and a tablet or laptop near it. With those two things
    and the server, you get the score follower, exercises, recording and games. Headphones and a MIDI router are optional.
  related: [learners, homeschoolers, gamers]
```

### automation

```yaml
- id: automation
  summary: Your Home Assistant, with a household around it.
  bullets:
    # Changed: the doorbell routine shows the camera briefly and then returns to the program, which is more exact than "pauses the show".
    - "Rules that span devices and data: workout effort switches on the fan, a doorbell puts the porch camera on the TV."
    - Energy, cameras and e-paper dashboards next to everything else.
  blocks:
    - heading: The house in one sentence
      body: >-
        Home opens with a status line: current power draw, lights on, doors open and where
        the last movement was. Below it, the day runs as lanes for power, doorbell rings and occupancy.
      icon: home
      source: __docs/reference/home/README.md
    - heading: Doorbell to the TV
      body: >-
        A Home Assistant doorbell trigger puts the porch camera on the living-room TV for a moment.
        Then the TV returns to what was playing.
      icon: bell-ringing
      source: __docs/runbooks/media-show-briefly-doorbell.md; __docs/reference/camera-feed.md
    - heading: Effort switches the fan
      body: >-
        During a ride, the server watches cadence, heart-rate zone and room temperature.
        When all three are high it turns on the fan's smart plug through Home Assistant.
      icon: wind
      source: __app_modules/wellness/fitness/server/adapters/GarageFanAdapter.mjs
    - heading: E-paper that sleeps
      body: >-
        An ESP32 e-paper panel wakes on a timer, asks the server for an image and goes back to sleep.
        The layout, with calendar, tasks, weather or a photo, is a config file.
      icon: layout-dashboard
      source: __docs/reference/eink/panel-system.md
    - heading: Triggers from anything
      body: >-
        An NFC tap, a barcode scan or a number dialed on a corded phone can start an action on a screen.
        Each trigger is a few lines of YAML.
      icon: bolt
      source: __docs/reference/trigger/schema.md; __docs/reference/trigger/events.md
  start: >-
    With Home Assistant already running and a browser, you get the Home dashboard and can expose
    lights and scenes on any phone. Dayside Station uses Home Assistant for the device layer and does not replace it.
  related: [selfhosters, fitness, housemates]
```

### gamers

```yaml
- id: gamers
  summary: Console classics and party games on your own screens.
  bullets:
    # Changed: server-side saves apply to the browser arcade; RetroArch keeps its saves on the playback device.
    - Retro games in a browser or on the TV, with browser saves kept per player on your server.
    # Changed: the phone is the host's controller; players buzz in with gamepads.
    - Party games where the host runs the board from a phone and everyone watches the TV.
  blocks:
    - heading: An arcade in the browser
      body: >-
        The arcade runs console games you supply in a browser on the TV, a tablet or a laptop.
        It takes a snapshot every 15 seconds and on exit, stored on your server.
      icon: device-gamepad-2
      source: __docs/reference/gaming/emulator-progress.md; __docs/reference/gaming/arcade-consoles.md
    - heading: Saves that belong to you
      body: >-
        Each signed-in player has their own saves. A save you made inside the game is never
        overwritten by an automatic snapshot.
      icon: device-floppy
      source: __docs/reference/gaming/emulator-progress.md
    - heading: RetroArch on the big screen
      body: >-
        On an Android TV box or tablet, Dayside Station launches titles in RetroArch with the cores
        and game files you set up. Pair Bluetooth controllers from the same screen.
      icon: device-tv
      source: __docs/reference/integrations/retroarch.md; __docs/reference/gaming/controller-pairing.md
    - heading: Party games with a host phone
      body: >-
        In the quiz game, the host picks clues on a phone while the board shows on the TV,
        and teams buzz in with gamepads. Draw and Charades rounds run on the same setup.
      icon: confetti
      source: __docs/reference/gaming/party-games.md
    - heading: Play windows and time limits
      body: >-
        The arcade can open only during set hours and meter time per player.
        The rules are config on your server.
      icon: hourglass
      source: __docs/reference/gaming/arcade-game-sessions.md
  start: >-
    With a laptop or tablet and the server, you get the browser arcade with your own game files
    and saves on your server. A TV, gamepads and a streaming box make it a living-room console.
  related: [media, fitness, music]
```

## Notes for review

1. **Strava.** Shipped and generic in code: per-user credentials, a scheduled import, and a webhook that writes session titles back. Setup is by hand. You register your own Strava API application and put the credentials in files; there is no connect button in the admin pages (only Withings has one). The scheduled import runs for the head of household unless a user is named. `__docs/runbooks/strava-webhook-setup.md` in the public repo hardcodes a specific `client_id`, and `strava-maintenance.md` names two scripts under `__backend/scripts/` that were not found. Copy says "with your own Strava API credentials".
2. **"From your watch".** Removed from the fitness bullet. A watch can broadcast live heart rate to the gym screen, and FitnessSyncer is a second import path, but "workouts from your watch" as a direct import was not confirmed.
3. **Finance viewers.** Finance is household-scoped, with one shared Buxfer login and no per-person budgets. The default roles `sysadmin`, `admin`, `parent` and `kiosk` include it; the default `member` role does not. More than one person can view it, but not every member by default. The role that grants it to a second adult is named `parent`, which reads oddly on the housemates page; the copy says "a role that includes Finance".
4. **Buxfer only.** Finance has one data source. The housemates page names it.
5. **Chores.** No chore tracking found. Removed from the families bullet.
6. **Sleep.** No sleep data source found. Removed from the lifeloggers bullet.
7. **Per-person media history.** Not confirmed; Plex is connected with one household token. Removed from the housemates bullet. Per-person food log, journal and connected accounts are supported by the per-user data layout, but multi-user Health was not tested end to end here.
8. **Housemates kits.** The card lists `kitchen-screen`, which is marked `planned: true` in kits.yml. The copy does not mention it.
9. **Shared calendar and lists.** These come from connected Google Calendar and Todoist or ClickUp accounts, shown on screens and e-paper panels. Dayside Station has no list editor of its own for this. The copy says "task list" and puts it on a shared screen.
10. **Party games.** The phone is the host's controller. Players buzz with physical gamepads. The old bullet ("phones are the controllers") overstated it.
11. **Retro saves.** Server-side, per-player saves are the browser arcade. RetroArch titles keep saves on the playback device.
12. **School on a phone.** School was confirmed on tablets and laptops. A phone layout for learners was not checked, so the learners bullet now says "tablet or laptop".
13. **Homeschoolers summary** kept as is, though "grades itself" is true only for quizzes and bubble sheets, and School's own README lists a syllabus-authoring UI, per-learner pass bars, writing delivery and a typing tutor as not built. Sentence Ladder needs a supplied corpus with audio.
14. **AI provider.** The morning edition, photo and voice food logging, voice-memo transcripts and the Health coach need an AI provider key configured. The pages do not say so; consider one line on the solo and lifeloggers pages.
15. **Android companion.** Voice-memo journaling uses the Android companion, which is built from source; no prebuilt APK is distributed. The Telegram journal bot is the alternative.
16. **Fingerprint approvals.** As built, a child's own fingerprint confirms spending and an admin fingerprint opens fitness games on Sundays. That is narrower than "unlocked by a parent's approval" on the card.
17. **Fan rule.** It only turns the fan on (once per session); something else turns it off. The copy says "switches on".
18. **Home Line calls** (phone to TV) work but have no sign-in at all; access is the home network. Left off the pages for that reason; it could go on housemates or families.
19. **Piano "practice history".** The music card's second bullet ("Practice history and progress kept from day one") was left unchanged. Studio takes, exercise progress and lesson completion are stored; a single practice-history view was not confirmed.
20. **Car log** (lifeloggers kit) has an OBD relay and an auto module in the repo but was not checked in depth and is not in the copy.
21. **Release status.** The homepage says the first release is planned for 2027. None of the pages repeat that; the build may want a shared line.
22. **Icons.** All icon names were checked against `node_modules/@tabler/icons/icons/outline/`.
