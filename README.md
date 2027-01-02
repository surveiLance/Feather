# Feather

A keyboard and touch badminton game with singles and doubles to 21, continuous rallies, configurable practice feeds and invite matches over Supabase Realtime or a local network.

On the home screen, pick **Play** (a match against the computer), **Play online**, **Tournament** or **Warm-up**. The next screen asks a few plain questions, such as singles or doubles, how good your opponent is and how you want to play, then **Start match**. Warm-up keeps its extra choices behind **More options**. Everyone on court stands on the right. Press **Change** under anyone to pick their character and racket, or beside the court to pick where you play. New players start with Advanced controls. Beginner, which handles the running, is one tap away before the tutorial, before a match and in Settings. **Pause** (Esc) holds everything you need during a match: resume, restart, learn to play, settings and the main menu. **Continue** on the home screen picks an unfinished match back up.

## Courts

Play at **Feather Arena**, **Covered Courts**, **City Sports Club** or **Sports Plaza**. Online the host picks the court for everyone under **Rules** in the room. The places are drawn in code in `public/venues.js`, in metres, so the match camera, replays and menu pictures all share one drawing. The crowd in Feather Arena is drawn in `public/fans.js`: about 600 seats in real rows and 24 people in eight poses. They shout with a smash and clap after a point, and are only painted again while somebody moves.

## Playing on a phone or tablet

The court opens in landscape even with rotation locked. Turn your phone sideways to play. In a portrait viewport the corner icon switches back to portrait and **Landscape** restores the wide court. In a landscape viewport the corner icon toggles fullscreen. Browsers without native fullscreen get a compact view instead. Use the left stick to move. Tap a shot on the right to prepare it, or hold it and steer with the stick to aim. Swipe up from Smash for a jump smash. Tap Block (Drop) or Lift (Clear) as a smash approaches to step into the return. Tap Net or Clear to chase a short shot. When serving, hold Short or High and release in green. Pause to access Restart.

Open **Settings → Controls → Touch** to change the size, opacity and position of the pads. Automatic enables them on touch devices. Choose Always on to try the layout with a mouse, or Off to use only a keyboard. Optional movement assist runs toward contact while you hold a shot in solo play. It starts off and does not apply to the tutorial or local multiplayer.

## First time on court

Choose **Beginner** for Drop, Clear and Smash. Tap Left, Center or Right before or after choosing a shot (A, S or D by default). Each return starts aimed down the middle. Footwork and depth are automatic. A smash goes down whenever the shuttle is overhead. One from the back of the court is slower, and one below the net only comes back softly. **Advanced** keeps manual positioning and hold-to-aim controls. Change styles under **Settings → Controls**. All players in a friend match use the host’s style and stamina setting.

Choose the tutorial on your first visit or select **Learn to play** on the home screen or in the pause menu to replay it. It first asks whether you want Beginner or Advanced controls, and plays a sample rally beside the question with every key lighting up as it is pressed (on a phone, the stick and buttons). It is the real game playing itself, not a video: `public/demo.js` presses the keys and finds a new good rally each time, and `public/keypad.js` draws them. Every step is also shown to you once before your turn. Press anything, or **Let me try**, to start at once, and **Show me again** to see it again. Advanced has six short steps: run, hit, aim, reach a short one, smash and serve. Beginner has four. The game stands still whenever it needs a key from you, so nothing is failed by being late or letting go early, and the key or button to press is lit up. The prompts use your saved controls. Press Enter after each step to continue, R to repeat it, or Esc to leave.

## Tournaments

**Tournament** on the home screen has a knockout cup and **Make your own**, and a UAAP season once the secret code is in. It always opens this list first. The one you are in the middle of is marked **In progress**, and pressing it continues where you were.

### Warm-up before the match

Every tournament match starts with a short knock-up: three clears, drives, net shots and smashes, in that order. In singles you warm up with your opponent. In doubles you and your partner stand on opposite ends. **Skip to match** at the side (or Enter) goes straight on, and the match starts by itself when you are done. There is no second one between sets. Turn it off for good under **Settings → Gameplay**.

### Make your own

A round robin between six clubs, then the semifinals and the final, with your rules: singles or doubles, one match or five per club, one set or the best of three, to 11 or 21, and how good the other clubs are. It starts at one singles match per club, best of three sets to 21. Between two sets you can stop and come back later. The rules are remembered.

### UAAP season

Opens with the secret code (see below). Pick one of six schools, singles or doubles, and a level. You meet the other five once, the top four reach the Final Four, and the losing semifinalists play for third. Every round is five matches (singles, singles, doubles, doubles, singles). All five are played in the round robin, and from the Final Four on the first school to win three goes through. You play one of them to 11, and the last one when it is 2 – 2. Your teammates' matches are drawn by team strength (`public/season.js`). The season saves by itself in the browser.

Everyone wears the uniform of their school, at home in its colours and away in the other kit (`public/schools.js` for colours, `public/uniforms.js` for the drawing). All matches are played in a hall of their own, with louder crowds for Ateneo against La Salle or UP, and in the final. The opponents are the game's own characters, not real athletes.

This is a fan-made mode. It is not connected to the UAAP or the schools, and it uses names and colours only: no crests, no sponsors, no league logo. The characters' own clothes carry no real club or brand either. The only logo is a small feather.

### Knockout cup

Singles or doubles, three rounds, each match first to 11. In singles eight players enter. Pick a level, then beat a quarterfinalist, a semifinalist and a finalist. The quarterfinal is a little easier than the level you picked and the final a little harder. Every character has a style on top of the level (Smasher, Defender, Net player, Fast hitter, Runner or All-rounder), shown with a tip before you play them. You can lose once and play that match again.

In **Doubles** you pick a partner and how good they are, and four other pairs enter. Nobody is in the draw twice, so with eleven characters that makes five pairs: you and one other pair play a quarterfinal, and the other three start in the semifinals. Your partner stays with you to the end. Doubles cups are counted separately.

The draw and the cups you have won are saved in the browser. The rules and styles are in `public/cup.js`, the page in `public/cupview.js`.

## Deploy on Vercel

Import the repository at its root with the **Other** preset. The included `vercel.json` runs `npm run build` and serves `dist/`. The static build bundles the Realtime client separately and loads it when you connect. The project URL and browser publishable key are in `public/online-config.js`. Never use a secret or service-role key here.

## Play over the internet

On the deployed site select **Play online → Invite a friend → Copy link**. Share the invite privately. Each friend opens the same link and taps **Join room**. Choose the teams before everyone selects **Ready**. If someone loses signal, switches tabs or takes a call, the match pauses and resumes when they return. Seats are held for a minute. If someone leaves during a match, everyone returns to the room and the same link still works. A guest who reloads can select **Join room** to take the same seat. The host must not reload or close the tab, as the match runs there.

**Invite a friend** makes a room only people with the link can join. **Play with anyone** puts the room in the list, so anyone browsing **Play online** can join. Open courts show their ID, controls, player and bot counts, and available sides. Full rooms and games in progress disappear from the open matches. A guest who leaves before play frees their seat.

**Ongoing matches** sits under them in the same window, with the names, live score and court of every match being played. **Watch** opens it from the host's end: score, calls, replays, emotes and last stands, with no way to touch the match. The players see how many are watching. Up to six people fit in the stands, and they share a fixed number of updates so a crowd never slows the players down. The host can untick **Let anyone watch** in the room, and the match is not listed at all. Watching uses a separate code (`audience.js`), so the invite is never shown to anyone but the people it was sent to. `public/spectator.js` draws the match from the same stroke data the players use, and checks every message before drawing it. Matches on a local network cannot be watched.

### Teams and bots

In the room the host picks **Against each other** or **On one team**. On one team seats two Normal bots on the other side and keeps the seat beside the host for a friend. Those links preselect **Host’s teammate**. To play 2v1, remove one bot. Guests can choose a side before joining or use **Move here** on an open seat before play.

A court holds four total players, including bots. The host can pick **Pair with me** to put a friend on Team A, or **Move to B** to play against each other. Use **+ Add bot** in an open seat, then choose Easy, Normal, Hard, Pro or Legend for that individual bot. The × removes it. Changes reset readiness. Leave one seat open for 2v1, or fill all four for doubles. A solo host can also play with three bots.

A cyan triangle marks your player. In doubles, both teammates see a blue cross where the shuttle will land and decide who takes the shot. After a lift, defend side by side. On attack, cover the net and back court. Only the diagonal receiver can take the serve. Either teammate can take the next return. The serving pair switches courts when it wins a point. Doubles uses the wide sidelines and the shorter rear service line. Clean wide returns target 24 cm inside each doubles sideline, versus 31 cm in singles. Three-player games use the same court with the solo player covering both service sides.

Friends who join with your link get a direct line to the host's device (`direct.js`, WebRTC), so shots skip the message server. Two STUN servers (Cloudflare and Google) help the devices find each other, and both players' devices learn each other's internet address. When two networks refuse to connect, both sides meet at Cloudflare's relay (TURN) in the nearest city. Players who join from the open list only ever use that relay, so strangers never see each other's address. Every stroke travels both ways at once and the first copy to arrive counts, while the steady updates use whichever route is quicker. Updates leave out what the other device can work out alone, so one fits in a packet or two, and none ever waits behind an older one. When a direct line cannot be made or goes quiet, the relay carries everything, and a match on a direct line also survives the relay dropping out. The bars next to a name show how quick the connection is. The host can also set the match speed to **Relaxed**, which gives everyone more time in fast rallies.

The relay needs a free Cloudflare TURN key. In the Cloudflare dashboard open **Realtime → TURN Server** and create a key, then add its ID and secret to the Vercel project under **Settings → Environment Variables** as `TURN_KEY_ID` and `TURN_KEY_API_TOKEN`, and redeploy. `api/turn.js` trades them for passes that last four hours, so the key never reaches a browser. Without a key friends still connect directly where their networks allow it, and everything else goes over Supabase as messages.

Each browser runs its own player, serve and contact, so nobody waits for the network (`public/netplay.js`). A hit is settled up to seven steps (70 ms) before it lands by playing ahead on a copy (`public/foresight.js`), and the other device is told right then. So both screens usually show it at the same moment, and the shuttle hardly has to slow down for the trip. Every update carries the step it was made at. A friend's body carries on from there the way their legs were pushing, and a change of direction on a direct line is sent at once. The host keeps the score, bots and rally order. Supabase Realtime Broadcast carries finished strokes, misses and body positions. Every online message is signed with a key that stays in the sender’s browser (`signed.js`). A player’s ID is a fingerprint of that key and the invite code is the host’s own ID, so nobody can pose as the host or another player, change a message, or send a copy of one again. Open listings are signed the same way. Listed hosts publish their room codes through Supabase Realtime Presence while seats are available. Anyone with the link can still watch the channel or ask for an open seat. The host’s browser runs the match, so a host could change their own copy of the game. Use this for casual games with trusted friends. There is no login, persistent match history or dedicated authoritative server. The match ends when a player leaves during play or stays away for over a minute, and the room stays open until the host closes it. The shuttle eases off slightly on its way to a remote player to hide the round trip. Part of the trip is taken off at the other end instead: an arriving stroke starts a little way along its path. The host trusts strokes reported by guests. Traffic counts toward the configured Supabase project’s Realtime and bandwidth quotas. The owner of a stroke says a moment ahead where they will meet the shuttle, so on the other screen it arrives at the racket just as the stroke does. The match menu shows the round trip to the other player and how many frames a second your own device manages, to tell a slow connection from a slow device.

To preview the static build locally, run `npm ci`, `npm run build` and `python3 -m http.server 8080 --bind 127.0.0.1 --directory dist`.

## Local development

Run `npm ci` and `npm start`, then open http://127.0.0.1:5173.

Press Enter to start a rally against the computer. R restarts, P pauses, M toggles sound, and F toggles fullscreen. Game speed (0.6×, 0.8×, 1×, 1.2×) is under **Settings → Gameplay** and starts at 1×.

## Local network games

Run `npm start` and open http://127.0.0.1:5173 on the host. Select **Play online → Invite a friend**, copy the invite link, and share it privately with a friend on the same trusted Wi-Fi. They open the link and select **Join room**. Choose teams and have all players select **Ready to play**. Before the first serve the host clears the shuttle and it lands pointing at whoever serves first, at random. After the last point a results screen offers a rematch, or brings everyone back to the same room to switch teams, players or settings. Keep the server running and the host tab open.

The Node server runs each room in memory over WebSockets. It accepts controls from the human seats and computes shuttle flight, movement, and scoring. Each player sees their own end of the court. If a player disconnects, the room closes. Unstarted rooms expire after 15 minutes. A local-only session can be started with `LOCAL_ONLY=1 npm start`.

The server listens on localhost and the first available private IPv4 interface. The invite link allows access to the game assets for the room, including the court sounds. The original team image is only served via localhost. This is a trusted LAN test using HTTP, with no public hosting or internet relay. If Wi-Fi changes, restart the server and share a new link.

## Setup

Open **Settings → Gameplay** to choose the points to win (5, 7, 11, 15 or 21) and adjust stamina and visual guides without restarting a rally. **Your stamina** is also asked right above Start, before each tournament match and next to Rematch. Off removes the meter and you never tire. Bots tire either way. Beginners never tire, so they are not asked. With friends, the host sets the court, stamina, control style and points to win (5, 7, 11, 15 or 21) for everyone under **Settings** in the lobby. **My player** sets your name, character, racket and racket hand. Names show in the lobby, on the scoreboard and above each player. Visual settings stay personal.

The blue cross predicts where an untouched incoming shot will land. The green ring shows where to stand and the yellow rings show your aim. You can toggle each separately, along with the dotted height guide, live height in meters and flight trail. Landing prediction and numeric height start off. The tutorial uses the original guides and stamina for its drills, then restores your settings.

**Right-handed** or **Left-handed** is a switch at the top of **Your player**, and of any opponent or partner you tap before a match. A left-hander is an exact mirror image of a right-hander, so nobody has an advantage: the backhand side is on the right, and so is the run that turns you for one with Shift.

Every character is good at something else (`public/stats.js`). Power, speed, defense, touch and stamina go up to 10, and the bars show under **Your player**. Izo is the best at 90, and the others are between 80 and 88. The same numbers change how bots with that character play. In a tournament the best two are always in the draw, and the very best waits in the other half. Turn **Player stats** off in Settings, or in a room's settings, to make everyone equal.

Choose Easy, Normal, Hard, Pro or Legend before each match. Easy slows incoming shots and gives the bot a shorter defensive reach. A Pro has a real player's limits instead of a fixed chance (`public/pro.js`): it needs a moment to react, its racket only reaches so far, and it tires. It gets back smashes hit at the body and many from the back of the court, learns which side you favour, and plays to the open court. Smash from close to the net and it goes steeply down in front of it, so it only gets there if it was already close. A jump smash is steeper and faster than a standing one. It lifts over you when you follow your smash in, digs in when it falls behind and eases off when it is well ahead. A Legend is a Pro that reads you sooner, gets more back, hardly slips up and tires much more slowly. It also attacks: about four in ten of your clears to the back come down as a smash, more with a smasher and fewer with a defender. Pro and Legend do not always run under a clear either. At times they push off sideways, left or right, and smash, clear or drop it in mid-air, which takes it sooner (`leapTo` in `public/opponent.js`). They do the same in doubles. It would rather run you around than end the point early, so rallies are about half as long again.

Every bot tires (`public/legs.js`). Each shot and every metre costs it something, smashes most of all. You notice nothing in a short rally. In a long one it slows down, reacts later and starts to miss, so no rally lasts forever, and making it run pays off. Most of its strength comes back between points. The line under its name on the scoreboard shows how much is left, and turns red with **tired** when it is running out. In doubles it is what the two of them have left together. With stamina on, a long rally drains you as well: from about your fourth shot every step and every shot costs more.

Bots mix up their smashes (`public/attack.js`): left, right, at the body, straight, or short and steep, and down the middle between two players in doubles. They avoid repeating themselves, aim behind you when you are running, and jump for some. Weaker levels aim closer to you. Starting a new game ends the one in progress, and your choices are saved locally.

- **Doubles** puts you and a bot partner against two bots, with no connection needed. On Easy your partner plays at Normal.
- **Singles** plays one game to 21 against the bot. Every rally scores. Win by two, with a cap at 30. You serve first. Each point gives you about a second to keep moving, then the point winner serves. Enter starts a rematch.
- There are three seconds between points, and an emote you pick still plays to the end. Press **Enter** or tap **Next point** to play on at once. Online the winners of the point decide, and the losers can ask them to.
- Between points hold **V** for the emote wheel, point at one of the eight and let go. The mouse, the direction keys and the shot keys all point, and 1 to 8 pick at once. On a phone press **Emotes** and drag onto one. A quick tap leaves the wheel open so you can pick, and it closes by itself after four seconds so the match goes on. Choose what goes on it under **Emotes** on the home screen, under **Your player**, or in the **Emotes** tab of an online room. There are 19, from the Griddy to a chicken dance. Bots wait while you look, and every emote gets to finish before the serve. `public/emotes.js` holds the list, lengths and poses, `public/wheel.js` the wheel and `public/locker.js` the picker.
- You have 25 seconds to serve, the limit the BWF has been trialling between points. When it runs out the other side gets the point. Lessons have no limit.
- **How high a clear goes** depends on how well you hit it. A clean one goes up high and lands on the back line. A poor one comes out low and short, and is over sooner, for you and for the bots. Nothing hangs in the air for more than about two seconds.
- **Smashes** are about 12% slower in online matches than against bots, and kills at the net about 6%.
- **Doubles** is played lower and faster than singles. Clears and lifts stay about 3.5 meters high at most levels, a bit higher on Easy and with Beginner controls, and bots pick drives, drops and blocks before they clear.
- In **Doubles**, whoever is at the net stays there and the partner covers deep shuttles behind them. Bots drive flat shuttles back.
- In **Doubles**, set your partner's level and the opponents' level separately before the match. Tap a bot there to choose its character, racket and racket hand, in Singles too.
- **Shot by shot** in **Warm-up** is a knock-up with a partner who plays your shot back: clear to clear, drive to drive, net to net, high lifts for you to smash, and smashes for you to defend. Pick the shots, their order and the number of each before you start, or choose Mixed. Tap any drill at the side during play to switch. `public/warmup.js` holds the drills.
- **Shot practice** repeats the shots you select, alternating sides on each pass through the list. Try Drop and Midcourt lift to practice moving forward and attacking a short lift.
- **Rally** keeps a return count. **Footwork** follows a fixed sequence of six targets.

Open **Settings** from the home screen or the pause menu. **Controls** lets you reassign the four shots, movement and jump. Click a key and press its replacement. Two actions swap if the key is already taken. Reset keys restores the defaults. **Gameplay** holds the speed and guides, and **Sound** the volumes. Every change saves by itself.

There are seventeen characters: eleven friends (Russell, Lance, Felipe, Bianca, Angie, Kenji, Izo, Cima, Toner, Pao and Diego) and six made-up ones (Juno, Mika, Tala, Suki, Nova and Vera). All of them are drawn in code in `public/originals.js`: faces, haircuts, expressions and shirts. They grit their teeth in a smash, smile after a point and look sad after losing one. Nine are men and eight are women. Bots never play as somebody who is already on court, unless you choose that yourself.

### Create your own player

Open **Your player** and press **Create your own player**, or do it in the lobby of an online room. Pick a face, a haircut, clothes, a name and a number. Everybody gets the same 32 skill points, from 4 to 9 in each of the five skills, so every player you make is rated 83: once the points are spent, raising one skill lowers another. You can keep six, and **Change this player** edits or deletes one.

They are saved in your browser on your device, not on a server. A whole player is one short line of text (`public/own.js`), so friends online see them exactly as you made them, and every line from another device is checked before it is drawn. `public/parts.js` lists everything there is to choose and `public/maker.js` is the screen.

### The secret code

Some things only open with a code, under **Codes** on the main menu: the friends' photographed faces, the UAAP season and the real names of the courts.

- Under **Your player**, **Real photos** shows the friends' photographed faces instead of the drawn ones.
- The photos are encrypted in `public/friends.bin` (AES-GCM, with a key made from the code by PBKDF2). The code is not in this repository, and neither are the plain photos.
- `node tools/lock.js "a new code"` changes the code. It needs `public/faces.png`, which stays on the owner's computer, and remembers the code in `.friends-code`, which Git ignores. Push `public/friends.bin` afterwards.
- A device that has opened it keeps the key until **Lock again**. `public/vault.js` holds the whole mechanism.

## How to play

In Singles, Doubles and Friends, hold **J** for a short serve or **I** for a high serve. Aim it with **A** (left), **S** (middle) and **D** (right), or with the stick or aim buttons on a phone. The green part of the bar is in, and the bright part inside it is the best spot: a high serve lands right by the back line and a short one skims the net. Aimed out to the side and well timed, it leaves at a steep angle and lands just inside the sideline. Let go early and it falls shorter and drifts to the middle, where a bot may smash it. Let go late and it runs towards the lines. Outside the green it is a fault. A fault awards the receiver one point. When you receive, you wait in the middle of your own service box instead of near the center line. The practice modes still use automatic feeds.

Move with WASD. The green ring suggests a stance. The yellow marker shows your intended target, which can shift with contact quality. The dotted line shows the shuttle's height above the floor. Tap a shot while moving and keep chasing with WASD. You can also hold the shot, aim with WASD and release to lock direction. Contact stays automatic. In reach, WASD makes small balance steps and aims until contact.

Hold **Shift** while running left to turn for a backhand, then tap Clear, Drop or Smash to hit it. Shift together with a shot does the same and runs there for you, and the direction keys only aim from then on. Keep Shift down and you turn your back to the net, hit it up high and turn back. Let go and you face the net again: after just a tap it is the same shot, played without the turn. Running right, or with the shuttle on your right, it stays a normal shot. Left-handed it is all the other way round. It is always hit off the floor, and a backhand smash is a little slower than the overhead one. Without Shift a high shuttle is always hit overhead or around the head. On a phone there is no button for it. Hold Clear, Drop or Smash, and when the shuttle is one for a backhand a **Backhand** spot shows up next to the shots. Drag your thumb there to turn, or just keep holding for the normal shot. Shift needs to be free of other bindings.

| Default | Shot |
| --- | --- |
| J | Drop |
| K | Drive |
| L | Smash |
| I | Clear |

Hold A or D to steer, or release both to hit straight. W aims deeper and S shorter. Tap L then Space to time a jump smash near the top of the jump. This also works with I for an overhead clear and J for a drop from the back. On a phone, hold Smash, Clear or Drop and drag it up (down is a backhand). Space alone jumps immediately. Sideways travel in the air is limited to about 0.59 m. Release the direction keys at contact for a short recovery shuffle toward base. Press a direction to take over immediately. You still have to cover the rest of the distance yourself.

The cleaner you meet a clear or a drop, the better it goes. A clean clear lands near the back line. Off a jump it is flatter, faster and about 15 cm inside it, which often forces a weak reply. A clean drop from the back dies close to the net, and off a jump it is struck down and gets there sooner. From the back of the court you have about 40 cm to spare around the best spot, and you step around a high one on your left instead of playing a backhand. You do not have to wait for a drop to fall. Hold a shot and you dash in to meet it at the tape: Net keeps it tight, Clear lifts it over them, and Drive becomes **Push**, flat past anyone who followed their drop in. Bots come in further the more you answer with a net shot, which leaves the back of the court open. A drop that floats up can be smashed or driven. From the back, bots pick between seven shots and rarely play the same one twice in a row. A short serve or net shot that floats over can be driven straight back, and so can yours. Against a Pro, mix your targets: after a few smashes to the sides it waits for them, and then the body is open.

Attacking a shuttle below the net sends it softly to midcourt, and so do most poor net shots and blocks. Fast smashes and really rushed or stretched replies can pop the shuttle up short and high. The trail turns orange and Smash lights up, so you or your partner can put it away. Bots take the same chance when you leave one up. A slow, high clear that comes down in midcourt is a chance too: Smash lights up, and from there it is much faster than from the back line. Bots leave one short now and then, Pros less often. A jump smash carries you up to about a metre and a half to either side, and Space and Smash can be pressed in any order. Anything that sits up near the net can also be driven: flat, fast and past everybody to the back of the court. A well-timed Block or Lift usually stays safe. Use L to attack a loose midcourt return. The closer you are to the net, the faster the finish and the harder it is to return. A smash straight down the line is the fastest. Turning it across the court slows it by up to a third, so in doubles cover the straight smash first. Bot defenders do the same. A smash costs 20 stamina and a jump smash costs 28. A drive is slower than a smash and costs 7. A well-positioned high finish within 3.05 m of the net costs 8 or 14 with a jump and avoids fatigue penalties. Drives and other smashes lose some power below 35%. Below 15%, the meter turns red and a mishit can go wide, long or into the net. The risk increases with fatigue, poor contact, jumping and aiming wide. Aim toward center for a safer return. The shot uses your stamina at contact before deducting the new smash cost. The first 40 cm of a run are free. Running costs 0.22 points per meter, plus 0.14 per meter of forward or backward movement. Slow down to recover. Between points you recover even while moving.

On short net feeds you can only play J for a net return or I for a deep clear. W accelerates forward. Holding a shot helps close the last steps so A and D can aim independently. Shift overrides the assist for manual footwork. Against a smash, J blocks and I lifts.

A split step happens automatically around the opponent's contact. If you get caught too far forward, try a clear to turn for a recovery shot. A balanced backhand can be effective. Late, stretched drops tend to float farther into court.

After every point in a match a small prompt at the side offers a replay. Press Y or tap Replay to watch it, or X to say no when a friend asks. You see up to eight shots that led to it at match speed, then the last one just a little slower, from a moving court camera. Match point plays by itself. Press Enter or Skip to leave a replay, or turn off Replays under Assists. Online, asking gives the others four seconds to answer, and it plays if more people say yes than no. The next serve then waits until everyone has finished or skipped. If nobody asks, the match is never held up.

A match doesn't jump straight to the score. After the last point the winners walk out under the lights and do a finish: tap one from the list at the side or press 1 to 5. Singles has Last stand (a beam from the eyes, kept for this moment), Siuuu, Dance floor, Rock star and Take a bow. Pairs have their own five, and partners online vote on one. The losing side gets a part as well, usually a painful one. Press Enter or Skip to go straight to the score. `public/finale.js` holds the finishes and timing, and `public/ceremony.js` draws the lights and effects.

## Development

The simulation runs at 120 Hz with quadratic drag and tuned playback rates. The poses are procedural. `public/footwork.js` tracks individual shoe positions on the court. `public/motion.js` handles the hip turn, shoulder action, grip and racket path. Both players use the same motion model. Steps never line up with the screen, so `public/smooth.js` draws the moment in between the last two, on any refresh rate. It also draws a slightly softer picture on a device that can't keep up, and goes back if that doesn't help.

### Motion references

The supplied Prannoy and Weng rally informed the overhead landing and recovery around 6.6–7.8 seconds, the turn for a late clear around 29–30.5 seconds and the split and low reach around 54–55 seconds. These are hand-tuned, right-handed interpretations. The video isn't needed to play.

- A run starts with two quick steps and then takes long strides of about a metre, with the legs passing each other. Small adjustments stay in order.
- Stance width and the load before the first push were informed by [a study of elite split steps](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0316632). The game never makes you wait for an animation before moving.
- Between shots the upper body follows the legs through a spring in `carryWeight` (`public/footwork.js`). It leans into a push-off, carries past a stop and lets the racket head arrive late. Players open their racket side to run back.
- Before you pick a shot the racket already follows the shuttle in (`follow` in `public/practice.js`), so one pressed at the last moment swings on from there instead of jumping to it. A lunge that misses swings on from wherever the racket is. None of this changes when or how well a shuttle is hit.
- `test/seamless.test.js` measures how far every joint moves in a single step. Run it as `JOINTS=1 node test/seamless.test.js` to see the numbers.
- The leg exchange follows [Badminton England's overhead drill](https://www.badmintonengland.co.uk/wp-content/uploads/2021/04/TRP-Social-Distance_-Full-Module-new.pdf#page=7). In a prepared forehand smash, the non-racket foot lands about 0.1 simulation seconds after contact and the racket foot follows at about 0.2 seconds.
- The lower hand and more gradual extension on a drop draw on [a motion study of clears, smashes and drops](https://www.jstage.jst.go.jp/article/jcoaching/30/2/30_193/_article/-char/en).

### Court audio

The sounds in `public/` are short cuts from two videos. The smash, jump smash, clear, drop, lift, two drives and two net shots come from a clip of a singles rally, each named by following the shuttle after the hit. That clip has no clean block, so that take, four shoe taps, three chirps and five longer skids are from our own court video. `public/court-audio.js` chooses takes by stroke, power and height, never the same take twice in a row, and varies pitch slightly. The hall echo is part of the recordings, so a smash only gets a little extra weight. Most steps are plain taps. Rubber chirps now and then and skids on hard stops. The far side is quieter and slightly filtered. **Settings → Sound** has separate volumes for racket hits and footsteps, with buttons to hear each one. [Research on perceived badminton impact sounds](https://www.jstage.jst.go.jp/article/jjske/20/2/20_TJSKE-D-20-00060/_pdf) informed the balance.

The metallic ring on each hit is added while playing, and the crowd shout on every jump smash and some standing ones is made in the browser by `public/crowd.js`. The stand also answers how a point went: nothing for a missed serve or a quick mistake, a few hands for a normal point, and everybody clapping and shouting for long rallies, a kill at the end of one, and match point. The clapping is cut from [Applause from 40 People #2](https://bigsoundbank.com/applause-from-40-people-2-s3518.html) by Joseph Sardin (CC0). The ring and the crowd each have a slider in Settings → Sound.

The music in the menu and at the end of a match is original. `tools/music.mjs` makes `public/menu.mp3` and `public/ending.mp3` from scratch (it needs Chrome and ffmpeg), and `public/music.js` plays them. The Music button on the menu turns it off, and Settings → Sound has a slider.

To cut the sounds again with Python 3 and FFmpeg, run `python3 tools/trim_court.py "/path/to/the/court-video.MOV" public`. Add `--rally` to cut the hits from the rally clip. The script contains the timestamps and fades.

### Checks

Run `npm test` for simulation checks. With Google Chrome installed, run `npm run build` followed by `node test/menu.js`, `node test/maker.js`, `node test/season.js`, `node test/secret.js`, `node test/freeze.js`, `node test/tutorial.js`, `node test/warmup.js`, `node test/sound.js`, `node test/mobile.js` and `node test/beginner.js` to check keyboard, touch and beginner controls. Run `node test/open-rooms.js` to verify live discovery, seat changes and co-op. Run `node test/spectate.js` for a third browser that finds a match in progress, watches it and leaves. Run `node test/lobby.js` to check match settings, characters and rackets in the online lobby. Run `node test/online.js` for a live two-browser Supabase rally, `node test/reconnect.js` to cut live connections and check recovery, and `node test/impostor.js` to check that someone without a seat cannot speak for the host or a player. Run `node test/rematch.js` to play an online match to the results screen and change teams in the same room. Use `node test/teams.js` for two friends against bots, `THREE=1 node test/teams.js` for 2v1 and `FOUR=1 node test/teams.js` for four human seats. With the server running and Google Chrome installed, use `node test/friends.js` for a two-browser multiplayer rally, `node test/modes.js` for practice and scoring, `node test/smoke.js` for keyboard and audio checks, `node test/setup.js` to test saved controls and skins, and `node test/poses.js` for a contact sheet in /private/tmp/strokes.jpg.
