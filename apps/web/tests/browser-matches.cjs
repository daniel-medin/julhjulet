const fs = require('node:fs');
const path = require('node:path');
const { runInBrowser } = require('./responsive.cjs');

async function playMatch(seed, players) {
  const check = (condition, message) => {if(!condition)throw new Error(message);};
  const generator = initial => {
    let value=initial>>>0;
    return ()=>{value+=0x6D2B79F5;let result=Math.imul(value^value>>>15,value|1);result^=result+Math.imul(result^result>>>7,result|61);return ((result^result>>>14)>>>0)/4294967296;};
  };
  Math.random=generator(seed);
  const decisions=generator(seed^0x12345678);
  RoomManager.enabled=false;
  document.querySelector('#room-screen').hidden=true;
  resetGameSession(players,36,100);
  const report={seed,normalSpins:0,rewardSpins:0,missions:0,openingMissions:0,secretAssessments:0,secretSuccesses:0,secretFailures:0,categories:{},checks:0};
  for(let action=0;action<10000;action++){
    check(GameStorage.validGame(game),'Invalid game state');
    check(game.middle+game.players.reduce((sum,name)=>sum+game.counts[name],0)===36,'Packages lost or duplicated');
    check(game.spinsPlayed===report.normalSpins && game.spinsPlayed<=100,'Spin limit or counter mismatch');
    report.checks++;
    if(game.finished){
      check(game.middle===0,'Packages left in the middle');
      check(game.finalOpeningConfirmed,'Final opening not confirmed');
      check(game.secretMissions.length===0 && !game.secretReward,'Secrets unfinished');
      check(game.spinsPlayed===100,'Wrong final number of spins');
      report.counts={...game.counts};report.middle=game.middle;
      report.consolation=game.consolation.map(prize=>({...prize}));
      report.consolationTotal=game.consolation.reduce((sum,prize)=>sum+prize.count,0);
      report.openingConfirmed=game.finalOpeningConfirmed;
      report.winners=summarizeGame(game).winners;
      report.status='passed';
      return report;
    }
    if(finalOpening.open){
      check(game.middle===0,'Opening starts before all gifts are distributed');
      check(game.secretMissions.length===0 && !game.secretReward,'Opening starts before secret rewards finish');
      check(document.querySelector('#final-opening-counts').children.length===game.players.length,'Final distribution not visible');
      document.querySelector('#confirm-final-opening').click();
      continue;
    }
    if(secretDialog.open){document.querySelector('#secret-ready').click();document.querySelector('#secret-read').click();continue;}
    if(secretAssessment.open){
      const success=report.secretAssessments++%2===0;
      report[success?'secretSuccesses':'secretFailures']++;
      document.querySelector(success?'#secret-yes':'#secret-no').click();continue;
    }
    if(pendingEvent){
      if(pendingEvent.waiting){const options=pendingEvent.waiting.options;document.querySelector('#event-choice').value=options[Math.floor(decisions()*options.length)];}
      else if(pendingEvent.done){report.missions++;if(pendingEvent.event.actions.some(a=>a.type==='open'||a.type==='openAll'))report.openingMissions++;}
      check(!next.disabled,'Pending event has no active button');next.click();continue;
    }
    if(resumePending || (turnCompleted && wheelMode!=='reward')){check(!next.disabled,'Turn transition blocked: '+JSON.stringify({spins:game.spinsPlayed,current:game.current,resumePending,turnCompleted,wheelMode,final:finalOpening.open,secret:secretDialog.open,assessment:secretAssessment.open}));next.click();continue;}
    check(!spin.disabled,'No actionable button');
    const reward=wheelMode==='reward';
    report[reward?'rewardSpins':'normalSpins']++;
    spin.click();
    for(let frame=0;activeSpin;frame++){
      check(frame<10,'Reduced-motion spin did not settle');
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    const category=reward?'reward':document.querySelector('#event-card').dataset.category;
    report.categories[category]=(report.categories[category]||0)+1;
  }
  throw new Error('Exceeded action limit');
}

const report={date:'2026-12-01',engine:'Local headless Chromium, actual DOM and game handlers, reduced-motion physics',players:Array.from({ length: 9 }, (_, i) => 'Spelare ' + (i + 1)),packages:36,spinsPerMatch:100,opening:'Final opening is confirmed by the test. Physical unwrapping cannot be verified by software.',matches:[]};
const output=path.resolve(__dirname,'..','rapporter','testmatcher-2026-12-01.json');
runInBrowser(async({page,evaluate})=>{
  await page('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
  for(let index=0;index<10;index++){
    const match=await evaluate(`(${playMatch.toString()})(${20261201+index}, ${JSON.stringify(report.players)})`);
    report.matches.push({match:index+1,...match});
    process.stdout.write(`Match ${index+1}: ${match.status}, 100 spins, middle ${match.middle}, opening ${match.openingConfirmed}, ${JSON.stringify(match.counts)}\n`);
  }
}).then(()=>{
  fs.mkdirSync(path.dirname(output),{recursive:true});
  fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
  console.log('Report: '+output);
}).catch(error=>{
  report.error=error.message;
  fs.mkdirSync(path.dirname(output),{recursive:true});
  fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
  console.error(error);process.exitCode=1;
});
