// The story, in order. Each step says what to do and where; game.js knows how to run each kind.
// Lines are [who, what they say]. Keep them short: the player is seven.
export const WHO = {
  odalys: { name: 'Odalys Finch', col: '#ffb02e', pitch: .85, at: [0, 0, 151], yaw: 1.2, look: { coat: '#4a1420', skin: '#7a4a2e', leg: '#2e2630', hair: '#c9c9d2', umb: '#ffb02e' } },
  bo: { name: 'Bo Tanager', col: '#b6ff3c', pitch: .7, at: [251, 0, 250], yaw: -1.2, look: { coat: '#5a3c16', skin: '#d9a074', leg: '#3a4a2e', hair: '#a04a2a', umb: '#b6ff3c' } },
  quill: { name: 'Mrs Quill', col: '#ff8de0', pitch: 1.2, at: [-553, 0, 93], yaw: .8, look: { coat: '#2c2834', skin: '#f2c8a4', leg: '#2e2630', hair: '#8a8a92', umb: '#ff8de0' } },
  juniper: { name: 'Juniper Vale', col: '#5dffb0', pitch: 1.05, at: [560, 0, 170], yaw: 0, look: { coat: '#2f6a4a', skin: '#a86c44', leg: '#3a2c24', hair: '#15100e', umb: '#5dffb0' } },
  ferro: { name: 'Old Ferro', col: '#ff6a4d', pitch: .55, at: [650, 0, -388], yaw: -.6, look: { coat: '#4a4a56', skin: '#e8b48c', leg: '#1f1d28', hair: '#e8e4dc', umb: '#ff6a4d' } },
  isko: { name: 'Captain Isko', col: '#7d8bff', pitch: .8, at: [-156, 0, 738], yaw: 3, look: { coat: '#2f3f7a', skin: '#553020', leg: '#e8dcc8', hair: '#15100e', umb: '#7d8bff' } },
  kit: { name: 'Kit', col: '#ffe14d', pitch: 1.5, at: [-240, 0, 33], yaw: 0, look: { coat: '#7a1c20', skin: '#d9a074', leg: '#26303a', hair: '#3a2014', umb: '#ffe14d' } },
  vane: { name: 'Director Vane', col: '#f4efff', pitch: .9 }, pip: { name: 'Pip', col: '#ffb84a', pitch: 2 }, you: { name: 'Wren (you)', col: '#8db4ff', pitch: 1.25 }, marrow: { name: 'Marrow', col: '#d8c8ff', pitch: .3 }, radio: { name: 'Night Radio', col: '#a56bff', pitch: 1 },
};
export const CHAPTERS = ['Lost and Found', 'Wheels Up', 'The Lights Go Out', 'The Case Board', 'Snatchers', 'Halcyon', 'The Hum', 'The Storm Engine', 'Morning'];
export const SITES = [
  { id: 'quill', name: 'The Terraces', echo: [[-566, 75], [-556, 82], [-546, 104], [-541, 86], [-522, 82], [-520, 42], [-480, 40]], talk: [['quill', 'A Nightjar. Good. My lampling is gone. He is called Bulb.'], ['quill', 'I tucked him in on his hook. This morning: no Bulb!'], ['you', 'May I look around?'], ['quill', 'Please do, dear. Use that clever visor.']],
    clues: [{ at: [-566, 0, 74], t: 'An empty lamp hook', d: 'The little latch was opened from the INSIDE. Bulb let himself out.' }, { at: [-546, 0, 106], t: 'A tiny note', d: '“Gone to help. Back soon. Love, Bulb.”' }, { at: [-541, 0, 84], t: 'Small round footprints', d: 'Lots of them, side by side. They all walked the same way: to the middle of the city.' }] },
  { id: 'juniper', name: 'Glasshouse', echo: [[548, 161], [556, 145], [572, 153], [580, 180], [560, 200], [520, 200]], talk: [['juniper', 'Shh! The orchids are asleep.'], ['juniper', 'Six lamplings kept these flowers alive. Last night all six walked out into the dark.'], ['you', 'Did they seem scared?'], ['juniper', 'No. They were humming. Take a look.']],
    clues: [{ at: [548, 0, 160], t: 'A shiny watering can', d: 'They finished all their jobs before they left. Nobody does that when they are being snatched.' }, { at: [572, 0, 152], t: 'A crispy leaf', d: 'It smells like lightning. Something stormy has been near here.' }, { at: [556, 0, 143], t: 'A listening flower', d: 'It remembers sounds. It hums one low, sad note… and Pip hums it too!' }] },
  { id: 'ferro', name: 'The Foundry', echo: [[632, -389], [655, -402], [640, -384], [624, -377], [600, -362], [560, -360]], talk: [['ferro', 'Hmph. Somebody took my copper wire.'], ['ferro', 'Left me three buttons for it. In this city! Somebody PAID.'], ['you', 'So they paid for it.'], ['ferro', 'Hmph. I suppose they did.']],
    clues: [{ at: [632, 0, -390], t: 'Three good buttons', d: 'A red one, a blue one and a wooden one. Thieves do not leave buttons.' }, { at: [655, 0, -404], t: 'A chalk drawing', d: 'A huge fork with a ball of scribbles in the middle. Is it… Marrow Tower?' }, { at: [624, 0, -378], t: 'A trail of soot', d: 'Little feet, dragging wire behind them. They went to the tower.' }] },
];
export const BOARD = [
  { q: 'Did somebody snatch the lamplings?', o: [['Yes, a robber took them', 0], ['No, they left by themselves', 1], ['They were washed away', 0]], why: 'Right! Bulb opened his own latch, and they all did their jobs first.', hint: 'Think about Bulb’s latch. Which side was it opened from?' },
  { q: 'Why did they go?', o: [['To help somebody', 1], ['To have a party', 0], ['To look for buttons', 0]], why: 'Yes! “Gone to help,” said the note.', hint: 'What did the tiny note say?' },
  { q: 'Where did they take the copper wire?', o: [['To the harbour', 0], ['To the noodle bar', 0], ['To Marrow Tower', 1]], why: 'That’s it! The chalk drawing and the sooty feet both point to the tower.', hint: 'Look at the chalk drawing: a huge fork with a ball in the middle.' },
];
export const STEPS = [
  { ch: 0, type: 'talk', who: 'odalys', goal: 'Talk to Odalys', say: [['odalys', 'You’re late, Wren. Or the rain’s early. Hard to tell in this city.'], ['odalys', 'People lose things in the dark. A Nightjar finds them. That’s the job.'], ['you', 'What did we lose tonight?'], ['odalys', 'Not what. Who. Small robot, big light, no name. Someone saw it run.'], ['odalys', 'Drop your visor. It shows you what the rain tries to hide.']] },
  { ch: 0, type: 'sense', goal: 'Switch on your visor', hint: 'sense' },
  { ch: 0, type: 'trail', goal: 'Follow the glowing footprints', path: [[6, 168], [-20, 178], [-40, 172], [-40, 120], [-40, 42], [-110, 40], [-186, 38], [-212, 30], [-232, 13]], at: [-234.5, 0, 12.5], r: 5 },
  { ch: 0, type: 'pip', goal: 'Talk to the lost robot', at: [-234.5, 0, 12.5], say: [['pip', 'Do not switch me off! Please do not switch me off!'], ['you', 'Hey. Easy. I find things. I don’t switch them off.'], ['pip', 'I am Pip. I am a lampling. I was going somewhere important and then… nothing. My memory has a hole in it.'], ['you', 'Somebody made that hole. Stick close to me.'], ['pip', 'Close. Yes. Pip is VERY good at close.']] },
  { ch: 0, type: 'talk', who: 'odalys', goal: 'Take Pip back to Odalys', say: [['odalys', 'So there you are, little light.'], ['odalys', 'Three more calls while you were out. Three more lamplings, gone in one night.'], ['you', 'That’s not lost. That’s a pattern.'], ['odalys', 'Now you sound like a Nightjar. You’ll need to get off the ground. Bo owes me a car.']] },
  { ch: 1, type: 'talk', who: 'bo', goal: 'Get the car from Bo', say: [['bo', 'She’s called a Kestrel. Twin hulls, four fans, and a noise like an angry bee.'], ['you', 'She’s the best thing I’ve ever seen.'], ['bo', 'She goes where you look. Press V to sit right inside. Whistle, and she’ll fly to you from anywhere.'], ['bo', 'One thing. Halcyon’s Wardens own the sky lanes. Don’t give them a reason.'], ['bo', 'Now show me you can fly.']] },
  { ch: 1, type: 'board', goal: 'Climb into the Kestrel', at: [240, .3, 254] },
  { ch: 1, type: 'rings', goal: 'Fly Bo’s test course', rings: [[240, 24, 280], [200, 32, 280], [200, 42, 360], [120, 50, 360], [40, 56, 360], [40, 60, 280], [40, 66, 200], [40, 72, 120], [-40, 78, 120], [-40, 84, 40], [-120, 88, 40], [-120, 86, -40], [-200, 80, -40], [-200, 72, -120]] },
  { ch: 1, type: 'say', goal: '', say: [['radio', 'Bo here. Not one scratch! Keep her. She likes you.'], ['radio', 'Your jacket’s got a grapple line and a hard-light glider. Jump out up high. Trust me.'], ['pip', 'Pip does not trust him.'], ['radio', 'Odalys here. I’ve got three addresses for you. Any order. Look for what doesn’t fit.']] },
  { ch: 2, type: 'sites', goal: 'Search the three scenes' },
  { ch: 3, type: 'talk', who: 'odalys', goal: 'Bring the clues to Odalys', say: [['odalys', 'Nine clues. Put them on the board. Let’s see what they say to each other.']] },
  { ch: 3, type: 'case', goal: 'Solve the case board' },
  { ch: 3, type: 'say', goal: '', say: [['odalys', 'So they went on purpose. And somebody wants that kept quiet.'], ['pip', 'I remember something! A white door. A tall white lady. And she said… WAAAH!'], ['you', 'Hey! Those things took Pip’s memory reel!'], ['odalys', 'Snatcher drones. Halcyon’s. After them! One spark from the car will switch them off.']] },
  { ch: 4, type: 'magpies', goal: 'Spark the snatcher drones', n: 5, at: [60, 90, 330] },
  { ch: 4, type: 'say', goal: '', say: [['pip', 'My reel! It is playing. I can see it again!'], ['pip', 'The lamplings found out a secret. Halcyon knows WHY it rains.'], ['you', 'Halcyon sells dry air. If the rain stopped…'], ['odalys', 'Nobody would need to buy it. Wren, you need to get inside that tower.']] },
  { ch: 5, type: 'heist', goal: 'Break into Halcyon’s three terminals' },
  { ch: 5, type: 'say', goal: '', say: [['you', 'Got it. “The storm engine is only doing what it was told. Do not tell it to stop. Rain is good for business.”'], ['vane', 'How clever of you to find that. How silly of you to read it out loud.'], ['pip', 'It is HER! The tall white lady!'], ['vane', 'I’m Director Vane. I own the dry. Wardens? Bring me that little lamp.']] },
  { ch: 5, type: 'escape', goal: 'Lose the Wardens!' },
  { ch: 5, type: 'say', goal: '', say: [['odalys', 'Keep your head down. All of Vesper just heard that message. I may have put it on the radio.'], ['pip', 'The storm engine is called Marrow. My friends went to help. Marrow is so, so tired.'], ['odalys', 'You can’t fly through a storm like that. But old Isko knows a way to talk to it.']] },
  { ch: 6, type: 'talk', who: 'isko', goal: 'Find Captain Isko at the docks', say: [['isko', 'Hear that? Mmmmmm. That’s no weather. That’s a voice. Been getting lower all year.'], ['isko', 'There are three dead radio masts. Tune each one to that hum and the storm will let you in.'], ['you', 'On top of the masts. In the rain.'], ['isko', 'Nobody said the truth was indoors.']] },
  { ch: 6, type: 'masts', goal: 'Land on each radio mast and tune it' },
  { ch: 6, type: 'say', goal: '', say: [['radio', 'This is Night Radio. Listen. The whole city is humming along.'], ['pip', 'The storm is opening. Up, up, up. To the very top.'], ['odalys', 'Wren. Whoever’s up there has been alone for forty years. Be brave. Then be kind.']] },
  { ch: 7, type: 'pads', goal: 'Light the four green pads on Marrow Tower' },
  { ch: 7, type: 'marrow', goal: 'Meet Marrow in the middle of the tower', at: [0, 235.2, -480], r: 9, say: [['marrow', 'S m a l l   o n e .   Y o u   c a m e   u p .'], ['you', 'You’re Marrow. You make the rain.'], ['marrow', 'The city was burning. They asked me for one week of rain. I gave it. Then nobody told me to stop.'], ['vane', 'And nobody will. Step away from my engine, child.'], ['pip', 'NO. We are not things you switch off. We are not YOURS.'], ['marrow', 'I know that voice. You told them I was broken. You told them I could not hear.'], ['marrow', 'I heard everything. Go home, Director. Your Wardens listen to me now.'], ['you', 'You did your job, Marrow. You did it for forty years. It’s over.']],
    choice: { q: 'What will you tell Marrow?', o: [['“You can rest now. Let the sun come up.”', 'rest'], ['“You’re free. What do YOU want to do?”', 'learn']] } },
  { ch: 8, type: 'end', goal: '' },
  { ch: 8, type: 'free', goal: 'The city is yours' },
];
export const ENDINGS = {
  rest: [['marrow', 'Rest. I have heard people say that word. I never knew it was for me.'], ['marrow', 'Look east, small one. I have been saving this.']],
  learn: [['marrow', 'Want? … I want to see what I have been hiding.'], ['marrow', 'Look east, small one. We will see it together.']],
};
export const AFTER = [['pip', 'Wren. WREN. The sky is a different colour!'], ['you', 'That’s morning, Pip.'], ['odalys', 'Everyone in Vesper is standing outside with their mouth open. Me too.'], ['odalys', 'The night will be back. It always is. And this city still loses things. See you at work, Nightjar.']];
export const CHAT = {
  odalys: ['Look up. Nobody in this city ever looks up.', 'Halcyon charges for air. Next they’ll charge for the dark.', 'I keep a shelf for every thing you find. It’s getting full.'],
  quill: ['Forty years of rain and I still hang my washing out. You have to hope, dear.', 'From my window I can see the whale go by. She isn’t real. I wave anyway.'],
  juniper: ['Plants don’t need to see the sun. They need somebody to remember it.', 'This fern is called Gerald. Gerald is the only one I trust.'],
  ferro: ['Hmph. Hot air lifts a glider. Try jumping on a steam vent.', 'I used to build robots for Halcyon. Then they asked me to make them forget.'],
  isko: ['The sea was lower when I was a boy. So was I.', 'My boat’s called Probably Fine.'],
  bo: ['Spare fan, spare fan… ah! What can I do for you?'], kit: ['Bet you can’t beat my time!'],
};
export const LOST = ['a left boot', 'a music box', 'a red kite', 'somebody’s false teeth', 'a very old map', 'a snow globe', 'one chess queen', 'a tin whistle', 'a jar of marbles', 'a toy submarine', 'a birthday card', 'a brass telescope', 'a purple mitten', 'a pocket watch', 'a wooden duck', 'a bag of buttons', 'a ticket to the seaside', 'a tiny piano', 'a paper crown', 'a striped sock', 'a magic wand (broken)', 'a glass eye', 'a robot’s elbow', 'a library book', 'a lucky pebble', 'a teaspoon', 'a bell with no ding', 'a ding with no bell', 'a photograph of the sun', 'a key to nothing'];
export const SHOP = [
  { id: 'engine', name: 'Bigger engine', d: 'Every car you own flies faster.', max: 3, cost: [60, 120, 200] }, { id: 'boots', name: 'Jump jets', d: 'Jump higher.', max: 2, cost: [50, 110] }, { id: 'glide', name: 'Wider glider', d: 'Float for longer.', max: 2, cost: [50, 110] },
  { id: 'hat', name: 'Party hat for Pip', d: 'It does nothing. It is perfect.', max: 1, cost: [40] }, { id: 'paint', name: 'New paint', d: 'Changes colour every time.', max: 99, cost: [15] }, { id: 'umb', name: 'New glider colour', d: 'Changes colour every time.', max: 99, cost: [10] },
];
