// The story, in order. Each step says what to do and where; game.js knows how to run each kind.
// Lines are [who, what they say]. Keep them short: the player is seven.
export const WHO = {
  odalys: { name: 'Odalys Finch', col: '#ffb02e', pitch: .85, at: [0, 0, 151], yaw: 1.2, look: { coat: '#8a2f5a', skin: '#7a4a2e', leg: '#2e2630', hair: '#c9c9d2', umb: '#ffb02e' } },
  bo: { name: 'Bo Tanager', col: '#b6ff3c', pitch: .7, at: [251, 0, 250], yaw: -1.2, look: { coat: '#c9852e', skin: '#d9a074', leg: '#3a4a2e', hair: '#a04a2a', umb: '#b6ff3c' } },
  quill: { name: 'Mrs Quill', col: '#ff8de0', pitch: 1.2, at: [-553, 0, 93], yaw: .8, look: { coat: '#5a3f7a', skin: '#f2c8a4', leg: '#2e2630', hair: '#8a8a92', umb: '#ff8de0' } },
  juniper: { name: 'Juniper Vale', col: '#5dffb0', pitch: 1.05, at: [560, 0, 170], yaw: 0, look: { coat: '#2f6a4a', skin: '#a86c44', leg: '#3a2c24', hair: '#15100e', umb: '#5dffb0' } },
  ferro: { name: 'Old Ferro', col: '#ff6a4d', pitch: .55, at: [650, 0, -388], yaw: -.6, look: { coat: '#4a4a56', skin: '#e8b48c', leg: '#1f1d28', hair: '#e8e4dc', umb: '#ff6a4d' } },
  isko: { name: 'Captain Isko', col: '#7d8bff', pitch: .8, at: [-156, 0, 738], yaw: 3, look: { coat: '#2f3f7a', skin: '#553020', leg: '#e8dcc8', hair: '#15100e', umb: '#7d8bff' } },
  kit: { name: 'Kit', col: '#ffe14d', pitch: 1.5, at: [-240, 0, 33], yaw: 0, look: { coat: '#ff6a4d', skin: '#d9a074', leg: '#26303a', hair: '#3a2014', umb: '#ffe14d' } },
  pip: { name: 'Pip', col: '#ffb84a', pitch: 2 }, you: { name: 'Wren (you)', col: '#8db4ff', pitch: 1.25 }, marrow: { name: 'Marrow', col: '#d8c8ff', pitch: .3 }, radio: { name: 'Night Radio', col: '#a56bff', pitch: 1 },
};
export const CHAPTERS = ['Lost and Found', 'Wings', 'The Lights Go Out', 'The Case Board', 'Magpies!', 'The Hum', 'The Storm Engine', 'Morning'];
export const SITES = [
  { id: 'quill', name: 'The Terraces', talk: [['quill', 'Oh, thank goodness, a Nightjar! My lampling is gone. He is called Bulb.'], ['quill', 'I tucked him in on his hook. This morning: no Bulb!'], ['you', 'May I look around?'], ['quill', 'Please do, dear. Mind the puddles.']],
    clues: [{ at: [-566, 0, 74], t: 'An empty lamp hook', d: 'The little latch was opened from the INSIDE. Bulb let himself out.' }, { at: [-546, 0, 106], t: 'A tiny note', d: '“Gone to help. Back soon. Love, Bulb.”' }, { at: [-541, 0, 84], t: 'Small round footprints', d: 'Lots of them, side by side. They all walked the same way: to the middle of the city.' }] },
  { id: 'juniper', name: 'Glasshouse', talk: [['juniper', 'Shh! The orchids are asleep.'], ['juniper', 'Six lamplings help me keep the flowers warm. Last night all six went away.'], ['you', 'Did they seem scared?'], ['juniper', 'No. They were humming. Take a look.']],
    clues: [{ at: [548, 0, 160], t: 'A shiny watering can', d: 'They finished all their jobs before they left. Nobody does that when they are being snatched.' }, { at: [572, 0, 152], t: 'A crispy leaf', d: 'It smells like lightning. Something stormy has been near here.' }, { at: [556, 0, 143], t: 'A listening flower', d: 'It remembers sounds. It hums one low, sad note… and Pip hums it too!' }] },
  { id: 'ferro', name: 'The Foundry', talk: [['ferro', 'Hmph. Somebody took my copper wire.'], ['ferro', 'Left me three buttons for it. Three! Good buttons, mind you.'], ['you', 'So they paid for it.'], ['ferro', 'Hmph. I suppose they did.']],
    clues: [{ at: [632, 0, -390], t: 'Three good buttons', d: 'A red one, a blue one and a wooden one. Thieves do not leave buttons.' }, { at: [655, 0, -404], t: 'A chalk drawing', d: 'A huge fork with a ball of scribbles in the middle. Is it… Marrow Tower?' }, { at: [624, 0, -378], t: 'A trail of soot', d: 'Little feet, dragging wire behind them. They went to the tower.' }] },
];
export const BOARD = [
  { q: 'Did somebody snatch the lamplings?', o: [['Yes, a robber took them', 0], ['No, they left by themselves', 1], ['They were washed away', 0]], why: 'Right! Bulb opened his own latch, and they all did their jobs first.', hint: 'Think about Bulb’s latch. Which side was it opened from?' },
  { q: 'Why did they go?', o: [['To help somebody', 1], ['To have a party', 0], ['To look for buttons', 0]], why: 'Yes! “Gone to help,” said the note.', hint: 'What did the tiny note say?' },
  { q: 'Where did they take the copper wire?', o: [['To the harbour', 0], ['To the noodle bar', 0], ['To Marrow Tower', 1]], why: 'That’s it! The chalk drawing and the sooty feet both point to the tower.', hint: 'Look at the chalk drawing: a huge fork with a ball in the middle.' },
];
export const STEPS = [
  { ch: 0, type: 'talk', who: 'odalys', goal: 'Talk to Odalys', say: [['odalys', 'There you are, Wren! Shake off your umbrella.'], ['odalys', 'Welcome to your first night at Finch and Daughter. People lose things in the rain. We find them.'], ['you', 'So I’m a real Nightjar now?'], ['odalys', 'You are. And here’s your first case. Somebody is lost, and they are very small.'], ['odalys', 'Put on your night goggles. They show you what other people miss.']] },
  { ch: 0, type: 'sense', goal: 'Turn on your night goggles', hint: 'sense' },
  { ch: 0, type: 'trail', goal: 'Follow the glowing footprints', path: [[6, 168], [-20, 178], [-40, 172], [-40, 120], [-40, 42], [-110, 40], [-186, 38], [-212, 30], [-232, 13]], at: [-234.5, 0, 12.5], r: 5 },
  { ch: 0, type: 'pip', goal: 'Say hello to the lost lampling', at: [-234.5, 0, 12.5], say: [['pip', 'Bzzt. Meep? Who… who is there?'], ['you', 'I’m Wren. I find lost things. Are you lost?'], ['pip', 'Pip is Pip! Pip was going somewhere important. But Pip fell in a puddle and forgot where.'], ['you', 'Then you’d better come with me.'], ['pip', 'Oh YES please. Pip will light the way!']] },
  { ch: 0, type: 'talk', who: 'odalys', goal: 'Take Pip back to Odalys', say: [['odalys', 'Well, hello, little lamp!'], ['pip', 'Meep!'], ['odalys', 'That’s odd. Two more people have rung about missing lamplings. And one more just now.'], ['odalys', 'Vesper is a big city. You’ll need wings. Go and see Bo at Moth Repair.']] },
  { ch: 1, type: 'talk', who: 'bo', goal: 'Find Bo at Moth Repair', say: [['bo', 'Wren! Odalys said you’d come. Look what I mended for you.'], ['bo', 'She’s a Moth. Four wings, two seats, and she only coughs a bit.'], ['you', 'She’s BEAUTIFUL.'], ['bo', 'She goes where you look. Up and down are easy too. And if you whistle, she’ll come to you, anywhere.'], ['bo', 'Hop in. Fly through my rings and she’s yours.']] },
  { ch: 1, type: 'board', goal: 'Climb into the Moth', at: [240, .3, 254] },
  { ch: 1, type: 'rings', goal: 'Fly through Bo’s rings', rings: [[240, 26, 290], [200, 44, 330], [120, 56, 320], [60, 66, 240], [0, 74, 150], [-40, 86, 40], [-120, 90, 40], [-120, 86, -40], [-120, 84, -120], [-200, 76, -120], [-200, 68, -200], [-280, 60, -200]] },
  { ch: 1, type: 'say', goal: '', say: [['radio', 'Bo here! Lovely flying! She’s all yours now.'], ['radio', 'Top tip: jump out in the air if you like. Your umbrella will float you down, and the Moth will catch you when you whistle.'], ['pip', 'Pip will keep his eyes shut for that bit.'], ['radio', 'Odalys here. Three people have lost their lamplings. Visit them in any order you like, and look for clues.']] },
  { ch: 2, type: 'sites', goal: 'Visit the three places and find the clues' },
  { ch: 3, type: 'talk', who: 'odalys', goal: 'Bring the clues to Odalys', say: [['odalys', 'Nine clues! Pin them up. Let’s think it through together.']] },
  { ch: 3, type: 'case', goal: 'Solve the case board' },
  { ch: 3, type: 'say', goal: '', say: [['odalys', 'You’ve got a proper Nightjar brain, Wren.'], ['pip', 'The tower! Yes! Pip was going to the tower! Pip has the song for the door inside his memory reel, and… WAAAH!'], ['you', 'Hey! Those magpies took Pip’s reel!'], ['odalys', 'After them! A spark from the Moth will switch them off. It doesn’t hurt them one bit.']] },
  { ch: 4, type: 'magpies', goal: 'Zap the magpies with your spark', n: 5, at: [60, 70, 330] },
  { ch: 4, type: 'say', goal: '', say: [['pip', 'Pip’s reel! Pip remembers! Pip remembers EVERYTHING!'], ['pip', 'The tower is called Marrow. Marrow makes the rain. And Marrow is very, very tired.'], ['you', 'So the lamplings went to help.'], ['pip', 'The door is made of storm. It only opens for the right hum. Captain Isko knows about hums.']] },
  { ch: 5, type: 'talk', who: 'isko', goal: 'Ask Captain Isko about the hum', say: [['isko', 'Ahoy, small detective. You hear that? Mmmmmm. That’s the tower. Been getting lower all year.'], ['isko', 'There are three old radio masts in the city. Tune each one to the tower’s hum and the storm will let you in.'], ['you', 'On top of the masts? In the rain?'], ['isko', 'Where else would you put a mast?']] },
  { ch: 5, type: 'masts', goal: 'Land on each radio mast and tune it' },
  { ch: 5, type: 'say', goal: '', say: [['radio', 'This is Night Radio. Listeners, the whole city is humming. Isn’t it lovely?'], ['pip', 'The storm is opening! Up, up, up, to the very top!'], ['odalys', 'Wren, love. Be careful. And be kind. Whoever is up there has been alone a long time.']] },
  { ch: 6, type: 'pads', goal: 'Light the four green pads on Marrow Tower' },
  { ch: 6, type: 'marrow', goal: 'Meet Marrow in the middle of the tower', at: [0, 235.2, -480], r: 9, say: [['marrow', 'S m a l l   o n e .   Y o u   c a m e   u p .'], ['you', 'Are you Marrow? Are you the one who makes the rain?'], ['marrow', 'Forty years ago the city was thirsty. They asked me for rain. One week of rain.'], ['marrow', 'Then everyone forgot to tell me to stop.'], ['you', 'So you just… kept going? All by yourself?'], ['marrow', 'I did not want to let anyone down.'], ['pip', 'The lamplings heard him getting tired. They came to share their light.'], ['you', 'Oh, Marrow. You did your job. You did it so well.']],
    choice: { q: 'What will you tell Marrow?', o: [['“You can rest now. Let the sun come up.”', 'rest'], ['“Do you want to learn sunny days as well?”', 'learn']] } },
  { ch: 7, type: 'end', goal: '' },
  { ch: 7, type: 'free', goal: 'Vesper is yours. Explore!' },
];
export const ENDINGS = {
  rest: [['marrow', 'Rest. What a lovely word.'], ['marrow', 'Look east, small one. I have been saving this.']],
  learn: [['marrow', 'Sunny days. I have only seen one in a picture.'], ['marrow', 'Teach me. I will try the first one… now.']],
};
export const AFTER = [['pip', 'Wren. WREN. The sky is a different colour!'], ['you', 'That’s morning, Pip. That’s what morning looks like.'], ['odalys', 'Every single person in Vesper is standing outside with their mouth open. Me too.'], ['odalys', 'Well done, Nightjar. Best case we’ve ever had.']];
// What people say once you already know them
export const CHAT = {
  odalys: ['People lose the funniest things. Look on rooftops, that’s my advice.', 'If you get stuck, look for the glowing marker, or open your notebook.', 'I keep a shelf for every thing you find. It’s getting full!'],
  quill: ['Forty years of rain and I still hang my washing out. You have to hope, dear.', 'From my window I can see the whale go by. Every night, the whale.'],
  juniper: ['Plants don’t need the sun to shine. They need somebody to remember what it was like.', 'This fern is called Gerald.'],
  ferro: ['Hmph. Steam lifts an umbrella, you know. Try jumping on a vent.', 'Those buttons are on my coat now. Don’t tell anyone.'],
  isko: ['The sea was lower when I was a boy. So was I.', 'My boat’s called Probably Fine.'],
  bo: ['Spare wing, spare wing… ah! What can I do for you?'], kit: ['Bet you can’t beat my time!'],
};
export const LOST = ['a left boot', 'a music box', 'a red kite', 'somebody’s false teeth', 'a very old map', 'a snow globe', 'one chess queen', 'a tin whistle', 'a jar of marbles', 'a toy submarine', 'a birthday card', 'a brass telescope', 'a purple mitten', 'a pocket watch', 'a wooden duck', 'a bag of buttons', 'a ticket to the seaside', 'a tiny piano', 'a paper crown', 'a striped sock', 'a magic wand (broken)', 'a glass eye', 'a robot’s elbow', 'a library book', 'a lucky pebble', 'a teaspoon', 'a bell with no ding', 'a ding with no bell', 'a photograph of the sun', 'a key to nothing'];
export const SHOP = [
  { id: 'engine', name: 'Bigger engine', d: 'The Moth flies faster.', max: 3, cost: [60, 120, 200] }, { id: 'boots', name: 'Springy boots', d: 'Jump higher.', max: 2, cost: [50, 110] }, { id: 'glide', name: 'Wide umbrella', d: 'Float for longer.', max: 2, cost: [50, 110] },
  { id: 'hat', name: 'Party hat for Pip', d: 'It does nothing. It is perfect.', max: 1, cost: [40] }, { id: 'paint', name: 'New Moth paint', d: 'Changes colour every time.', max: 99, cost: [15] }, { id: 'umb', name: 'New umbrella colour', d: 'Changes colour every time.', max: 99, cost: [10] },
];
