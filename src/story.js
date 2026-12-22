'use strict';
const Story = (() => {
  // Portrait sheet, column and row. Choices carry the destination and optional state changes.
  const people = {
    celeste:['Celeste Bell','Singer','company',0,0],
    reed:['Reed Mercer','Private detective','company',1,0],
    nell:['Nell Quinn','Press photographer','company',0,1],
    oscar:['Oscar Hart','Architect','company',1,1],
    leo:['Leon King','Tenor saxophone','staff',0,0],
    may:['May Lin','Pianist','staff',1,0],
    otto:['Otto Silva','Bartender','staff',0,1],
    vera:['Vera Cross','Croupier','staff',1,1],
    drink:['The house list','Garnet Bar','details',0,0],
    phone:['House telephone','Salon Rouge','details',1,0],
    june:['June Bell','On the line · WMR','details',1,0],
    cat:['The onyx panther','Observatory','details',0,1],
    photo:['A silver negative','Garnet Bar','details',1,1]
  };
  const cast = Object.keys(people).slice(0,8);
  function fresh(hero) {
    return {hero, tokens:20, visited:['lounge'], room:'lounge', met:[], seen:[], spins:0, wins:0, flags:{}, track:'velvet'};
  }
  function tasks(s) {
    const f=s.flags;
    const items=[
      ['Speak to Celeste in the Moon Lounge.',s.met.includes('celeste'),'lounge'],
      ['Play May’s five notes at the grand piano.',f.phrase,'blue'],
      ['Look at the clock tower through the glass.',f.signal,'lookout'],
      ['Call June on the telephone in Salon Rouge.',f.call,'salon'],
      ['Take the news to Celeste for her midnight set.',f.ending,'lounge']
    ];
    if(f.case || f.plate || f.photo)items.push(
      ['Find the missing negative by the onyx panther.',f.plate,'lookout'],
      ['Decide what to do with Nell’s picture.',f.photo,'bar']
    );
    return items;
  }
  function scene(id,s) {
    const f=s.flags, j=s.hero==='julian', name=j?'Julian':'Vivian';
    const bye=['Until later.','exit'];
    const panel=(who,line,...choices)=>({who,line,choices:choices.filter(Boolean)});
    const again=(who,line,...choices)=>panel(who,line,...choices,['Ask something else.',who],bye);
    const ready=f.call&&f.phrase;
    switch(id) {
      case 'celeste':
        if(f.ending)return panel(id,'There you are, '+name+'. I got a telegram during the break. Just two words. “Again, please.” You know my sister. She always did have terrible manners.',
          ['One more chorus, then.','encore'],['What will you do tomorrow?','morning'],bye);
        if(ready)return panel(id,'You found June. And that little run of notes… I haven’t heard it since we shared a piano stool. What should I say when the red light goes on?',
          ['“For my sister, June Bell.”','dedicate'],
          ['Say nothing. Let her hear those five notes.','secret'],bye);
        return panel(id, f.asked?
          (f.call?'I keep trying to picture her at that desk. What did she sound like?':f.phrase?'May’s got the ending, then. Now we just need my sister on the other end of the wire.':'I’ll be right here until the band calls me up. Any luck?'):
          (j?'Julian Vale. The man who can make a radio out of a hatpin. Could you get a song across the river for me?':'Vivian Ward. I know that look. I read your column every morning on the train. Tonight, could I ask you to leave one name out of it?'),
          [f.asked?'Tell me about the song.':j?'Who’s listening?':'Off the record. Whose name?', 'sisters',{asked:true}],
          [f.phrase?'May and I found the ending.':'What does the band need?', 'musicHelp',{asked:true}],
          [f.call?'June said to leave the line open.':'Where can I reach your sister?','lineHelp',{asked:true}],bye);
      case 'sisters':return panel('celeste','June wrote our first song on the back of a grocery bill. I sang it on the air and the announcer gave me all the credit. I let him. Seven years since she’s spoken to me.',
        ['Let’s get her on the line.','lineHelp'],['Can you still sing it?','musicHelp'],bye);
      case 'musicHelp':return again('celeste',f.phrase?'D, F, A, G, E. Our mother used to whistle that to call us in for supper.':'Five notes are missing from May’s arrangement. In the Blue Room there’s a scrap of paper on her piano. Try it on the keys. You’ll hear where the tune needs to go.', ['Take me to the piano.','room:blue']);
      case 'lineHelp':return again('celeste',f.call?'She used to keep the wire open so I could hear her tap a pencil in time. I wonder if she’ll do it tonight.':f.signal?'Two blue flashes! Good. Try the black telephone in Salon Rouge. Ask for the night engineer at the clock tower.':'June runs the radio desk under the big clock across the river. Look at the clock tower through the glass. Two blue flashes mean she’s on duty.',
        !f.call&&[f.signal?'Find the telephone.':'Go to the observatory.',f.signal?'room:salon':'room:lookout']);
      case 'dedicate':return panel('celeste','“Good evening. This is Celeste Bell. You’re about to hear a song by June Bell, the best songwriter this city ever forgot.” How was that?',
        ['Perfect. Give them the downbeat.','encore',{ending:'dedication'}],['One more thought…','celeste']);
      case 'secret':return panel('celeste','May can play the first five notes alone. I’ll write June’s name on the new arrangement. This time she gets the first copy.',
        ['Let May begin.','encore',{ending:'secret'}],['One more thought…','celeste']);
      case 'morning':return again('celeste','Catch the first ferry across. Take her a bag of peaches. She always liked the ones with the little bruises best.');
      case 'reed':return panel(id, f.photo==='return'?'Nell’s got the negative back? Good. I’ll tell my client I dropped it down the lift shaft.':f.photo==='print'?'Well, that’s the end of my career as a man of mystery. My mother’s ordered six copies.':f.case?'I can’t say who hired me. I can say he had my exact height, weight and hat size.':'You see a roll of film anywhere? I’ve checked every pocket in the place. Most of them mine.',
        !f.photo&&[f.plate?'What was on the film?':'What happened to it?','reedCase',{case:true}],
        [j?'You’re standing on my aerial lead.':'I’ve seen you outside the Gazette.','reedJob'],
        ['Who’s the gentleman with the cane?','reedOscar'],bye);
      case 'reedCase':return again('reed','Nell caught me at the animal shelter, in my work clothes, singing to a litter of kittens. Last I saw that negative it was under the only cat up here with a diamond collar.',
        [f.plate?'I’ll talk to Nell.':'I’ll try the observatory.',f.plate?'room:bar':'room:lookout']);
      case 'reedJob':return again('reed',j?'So that’s why the band sounds better when I put my weight on the left foot.':'Your night editor and I play chess. He takes a week to make a move and he still has to ask the copy boy.');
      case 'reedOscar':return again('reed','Oscar designed the top twelve floors. Go ask him why the telescope points straight at his old apartment.');
      case 'nell':return panel(id, f.photo==='print'?'“The softest touch in the city.” It made the evening edition. The shelter’s phone hasn’t stopped ringing.':f.photo==='return'?'Reed looked so relieved I nearly took his picture all over again.':'Hold that pose, '+name+'. A little to the left. Lovely. Now if I could only keep track of my film.',
        !f.photo&&[f.plate?'I found your negative.':'Missing a picture?',f.plate?'exposure':'lost',{case:true}],
        [j?'Need a hand with that flash?':'Is there a story here?','assignment'],
        ['May I see the skyline through your lens?','window'],bye);
      case 'lost':return again('nell','A strip of film in a little paper sleeve. I set it down to sketch the necklace on that black cat in the observatory. Honestly, what kind of thief steals a single frame?',['Look for the negative.','room:lookout']);
      case 'assignment':return again('nell',j?'Thanks, but it’s working. There’s a full moon on one side of that window and a room full of diamonds on the other. Guess which one needs help.':'My editor wants somebody important looking bored. I’m going to give him somebody ordinary having the time of his life.');
      case 'exposure':return panel('photo','A detective in a pinstripe suit cradles a kitten in his hat. Nell turns the film toward the lamp. “Reed gave me permission last week. I think he’s having second thoughts.”',
        ['Ask Reed if the shelter can use it.','publish',{photo:'print'}],
        ['Give him the original as a keepsake.','returnPlate',{photo:'return'}]);
      case 'publish':return panel('nell','He says yes, on one condition. We print the adoption desk’s number right under his face. Hand me that telephone, will you?',bye);
      case 'returnPlate':return panel('nell','I’ll put it in a little envelope. You know, I think he’s already taken that striped one home.',bye);
      case 'oscar':return panel(id,'When I drew these windows, the owner asked if they’d hold the weight of the moon. He was quite serious.',
        ['What did you tell him?','weight'],
        ['What can I see through that telescope?','lens'],
        ['Does it really point at your old apartment?','apartment'],bye);
      case 'weight':return again('oscar','I sent him an invoice for one extra girder. Paid for the whole brass telescope.',['Try the telescope.','scope']);
      case 'lens':return again('oscar','Try the clock tower. A little blue light just below the dial belongs to the radio station. When it winks twice, the night engineer is listening.', ['Look for the light.','scope']);
      case 'apartment':return again('oscar','Only on Sundays. My grandson grows tomatoes on the fire escape. The boy sends me a progress report in semaphore.');
      case 'leo':return panel(id,f.ending?'Did you hear that last chord? The whole room breathed out together. I’m keeping that one.':'Pick a tune, '+name+'. I’ve got a reed that’s good for another hour and a train I’d be delighted to miss.',
        ['What’s on the set list?','set'],['Where did you get that sound?','horn'],['Tell me about May.','duo'],bye);
      case 'horn':return again('leo','I spent a summer beside the elevated tracks. If I played too sweet you couldn’t hear me. Too loud and every baby on the block came in on the chorus.',['Watch the express.','street']);
      case 'duo':return again('leo','On our first date we sat at that piano for four hours. Didn’t say a word. Afterward she told me I talked too much.');
      case 'may':return panel(id,f.phrase?'You’ve got it. I’ll keep the five notes ready for Celeste. Want the bench for a little while?':'I found June’s grocery bill folded inside a book of waltzes. Milk, pears, two pounds of sugar, then five notes. Here, try them on the piano.',
        [f.phrase?'Let me improvise.':'I’ll try the five notes.','piano'],
        ['How did you meet Leon?','date'],
        ['Could we hear a piano waltz?','song:blue'],bye);
      case 'date':return again('may','He turned up with a bouquet of sheet music under one arm. On the train home someone stole his hat. It took us a year to find one with the right tilt.');
      case 'otto':return panel(id,f.drink?'Another '+f.drink+'? Or are we feeling adventurous?':j?'Mr. Vale, the radio in my kitchen is still picking up the coast guard. My wife thinks it improves the breakfast hour.':'Miss Ward, my mother framed your review. “The ice is cut so clean it could pass for a diamond.” Our ice boy has asked for a raise.',
        ['What are you pouring?','drink'],['What do people order after midnight?','after'],['How does the singer take her coffee?','coffee'],bye);
      case 'after':return again('otto','Depends how the roulette wheel treats them. Black coffee if they lose. Champagne if they win. Tap water if they own the place.');
      case 'coffee':return again('otto','Strong, with a little orange peel. Her sister takes hers just the same. I still put out two cups before I remember.');
      case 'drink':return panel(id,'Otto slides three coasters across the bar. “Choose by color. I promise the blue one tastes better than it looks.”',
        ['Ruby • cherry and rye','ruby',{drink:'Ruby'}],
        ['Moonlight • lemon and gin','moonlight',{drink:'Moonlight'}],
        ['Bluebird • blueberry soda and lime','bluebird',{drink:'Bluebird'}],bye);
      case 'ruby':return again('otto','Two black cherries. One for you and one for whoever talks you into staying for the next set.');
      case 'moonlight':return again('otto','A curl of lemon and a cold stem. Hold it up to the moon. See that little rainbow?');
      case 'bluebird':return again('otto','Not a drop of liquor in it. Leon swears by it before a show, although I suspect he just likes the little paper umbrella.');
      case 'vera':return panel(id,s.spins?'You’ve played '+s.spins+(s.spins===1?' round':' rounds')+' at my table tonight. I remember every number. Faces are a different matter.':'Twenty brass tokens on the house. Pick a color if you’re feeling shy. Pick a number if you think we’ve met in a dream.',
        ['Deal me in.','roulette'],['What’s your lucky number?','chance'],['Does that telephone ever ring?','wire'],bye);
      case 'chance':return again('vera','Seventeen. My tram home. If I hear it coming, I run.',['Try seventeen.','roulette']);
      case 'wire':return again('vera','It’s a private line to the radio people and a very public line to the hotel kitchen. Take care which one you order eggs from.', ['Lift the receiver.','phone']);
      case 'phone':return panel(id,f.call?'June has left the studio line open. A pencil taps in time at the far end.':'The operator picks up before the first ring. “Meridian switchboard. Who may I connect you to?”',
        [f.call?'Listen in.':'The clock tower, please.',f.call?'listen':f.signal?'call':'busy',f.signal&&!f.call?{call:true}:{}],
        ['The hotel kitchen.','eggs'],['The front desk.','desk'],['Hang up.','exit']);
      case 'busy':return panel('phone','“The desk goes live when the blue window under the clock flashes twice. Check through any of the big windows, dear, then give me a ring.”',
        ['Go to the telescope.','room:lookout'],['Hang up.','exit']);
      case 'call':return panel('june',j?'Julian? I thought I recognized the hum on that line. Celeste sent you, didn’t she?':'Vivian Ward? I read your column. If this is about my sister, I’d rather keep it out of the papers.',
        [j?'She’s playing your song tonight.':'You have my word. She wants to play your song.','answer'],['Could you leave the line open?','listen']);
      case 'answer':return panel('june','She kept the grocery bill? Oh, that silly thing. Give me a second to patch her in. Tell her I’m listening. Tell her … tell her the pears were ripe after all.',
        [f.phrase?'Find Celeste.':'Go to May’s piano.',f.phrase?'room:lounge':'room:blue'],['Set down the receiver.','exit']);
      case 'listen':return panel('june',f.ending?'“She did it.” A small laugh, then a very long silence. “What time does the first ferry leave?”':'“I’m here. Tell my sister I’m ready whenever she is.”',['Hang up.','exit']);
      case 'eggs':return panel('phone','“Two poached, one slice of rye, a pot of coffee. Someone up there orders it every night. You’re the first one who ever waited for an answer.”',['Back to the operator.','phone'],bye);
      case 'desk':return panel('phone','“The elevator stays on eighty-six until dawn. There’s no need to hurry.”',['Back to the operator.','phone'],bye);
      case 'cat':return panel(id,f.plate?'A tiny brass inscription on the plinth reads “Midnight, patron of lost things.” A glass diamond catches the light.':'The panther’s collar throws little moons across the ceiling. A strip of wax paper peeks out beneath one paw.',
        !f.plate&&['Lift the paper.','found',{plate:true,case:true}],['Trace the inscription.','name'],bye);
      case 'name':return panel('cat','“Midnight, patron of lost things.” Someone has polished the little cat’s ears to a mirror shine.',['Look again.','cat'],bye);
      case 'found':return panel('photo','You hold the strip to the light. A photographic negative. There’s a note in pencil on the sleeve. “N. Quinn, return to the bar.”',
        ['Take it to Nell.','room:bar'],['Keep it safe for now.','exit']);
      case 'ice':return panel('drink','Two champagne flutes wait in a bucket of chipped ice. Someone has tied a scarlet thread around one stem.',
        ['Raise a glass to the city.','toast',{toast:true}],['Visit the bartender.','room:bar'],bye);
      case 'toast':return panel('drink','Somewhere across the river, a light winks back.', ['Go to the window.','window'],bye);
      case 'charts':return panel('oscar','My maps are all a little out of date. There’s a whole new constellation along the river now. I call it the Municipal Electric Company.',
        ['Try the telescope.','scope'],['Tell me about these windows.','oscar'],bye);
      case 'fire':return panel('vera','That’s a real fire. They bring the logs up in the lift. Last week we found a very small owl in the kindling.',
        ['Did it survive?','owl'],['Sit back and listen.','booth'],bye);
      case 'owl':return again('vera','It lives in the chandelier now. If you hear something that sounds like a flute, look up.');
      case 'sofa':return panel('drink','A booth by the glass. The rain is starting to fall, and the band sounds just right from here.',
        ['Settle in and listen.','booth'],['Request a song.','set'],bye);
      default:return null;
    }
  }
  return {people,cast,fresh,tasks,scene};
})();
if(typeof module!=='undefined')module.exports=Story;
