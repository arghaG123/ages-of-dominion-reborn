import fs from 'node:fs';
import contract from '../../src/data/implementation-contract.json' with {type:'json'};
import data from '../../src/data/reference-data.json' with {type:'json'};
import worlds from '../../src/data/adventure-worlds.json' with {type:'json'};
import {newCampaign,command,advance,advanceActiveDefense,getRegionDefinition,adventureJourneyComplete,validate} from '../../src/core/campaign.js';
import {adventureGeometryForWorld,adventureMap,routeTo} from '../../src/core/navigation.js';
import {encode,decode} from '../../src/core/save.js';
let state=newCampaign(contract,data,1000,4202);let id=0;let commands=0;const rows=[];
const action=(type,payload={})=>{state=command(state,{id:'journey-'+(++id),type,payload},state.clock,data);commands++;};
function purchase(type,payload){for(let retry=0;;retry++){try{action(type,payload);return;}catch(e){if(!/Not enough resources/.test(e.message)||retry>8)throw e;state=advance(state,state.clock+3600000,data);}}}
function geo(){return adventureGeometryForWorld(contract.geometry.adventure,worlds.find(w=>w.id===state.adventureWorldId),state.seed);}
function map(){const m=adventureMap(geo());for(const k of state.adventure.resolvedGuards)m.guards.delete(k);return m;}
function travel(goal){for(let limit=0;limit<200;limit++){const start=[state.adventure.x,state.adventure.y];if(start.join(',')===goal.join(','))return;const route=routeTo(map(),start,goal);const step=routeTo(map(),start,route.cells[0]);if(step.cost>state.adventure.moves){action('END_DAY');continue;}action('MOVE',{path:step.cells});}throw Error('Travel did not terminate');}
function chooseOffers(){for(let i=0;i<40;i++){const offer=state.hero.offers.find(o=>!o.chosen&&!o.declined);if(!offer)return;action('CHOOSE_SKILL',{skill:offer.choices.includes('firstaid')?'firstaid':offer.choices[0]});}throw Error('Offer queue did not terminate');}
try{
for(const [index,building]of ['lumber','farm','quarry','mine','barracks','hall','workshop'].entries()){purchase('BUILD',{plotId:'P'+String(index+1).padStart(2,'0'),building});state=advance(state,state.buildJobs[0].completesAt,data);}
for(let i=0;i<20;i++){purchase('RECRUIT',{role:'melee'});purchase('RECRUIT',{role:'ranged'});}
action('ENTER_ADVENTURE');
for(let index=0;index<12;index++){
const region=getRegionDefinition(state.adventureWorldId);const record={world:region.id,guardWins:0,shrine:region.shrine.type};
for(const target of region.requiredObjectives.filter(o=>o.type==='guard')){const cell=geo().anchors[target.targetId].map(Math.floor);travel(cell);action('BEGIN_ENCOUNTER');action('BATTLE',{action:'auto'});if(state.battle.outcome?.winner!=='p')throw Error('Required guard not won: '+region.id);action('SETTLE_BATTLE');record.guardWins++;chooseOffers();}
travel(geo().sites.find(s=>s.id==='shrine').approach);
if(region.shrine.type!=='spell'||state.hero.skills.wisdom<3){action('VISIT_ADVENTURE_SHRINE');chooseOffers();record.shrineClaimed=state.adventure.claimedSites.includes('shrine');}else record.shrineOptionalExhausted=true;
travel(geo().anchors.food.map(Math.floor));action('CLAIM_ADVENTURE_CACHE',{id:'food'});
travel(geo().sites.find(s=>s.id==='town').approach);
if(region.settlement.hostile){action('START_ADVENTURE_DEFENSE',{siteId:'town'});action('DEPLOY_DEFENSE');action('DEPLOY_ARMY',{stackId:state.army.find(a=>a.type==='melee').id});for(let frame=0;frame<20000&&state.defense.status==='ACTIVE';frame++)state=advanceActiveDefense(state,.25);if(state.defense.winner!=='p')throw Error('Defense not won: '+region.id);action('SETTLE_DEFENSE');record.captured=true;chooseOffers();}
travel(region.exit.approach);state=decode(encode(state,data),data);record.reload=true;record.moves=state.adventure.moves;rows.push(record);if(region.nextRegionId)action('TRAVEL_REGION',{targetRegionId:region.nextRegionId});}
if(!adventureJourneyComplete(state))throw Error('All-realm completion not established');
fs.writeFileSync(new URL('./command-journey.json',import.meta.url),JSON.stringify({status:'PASS',scope:'ISOLATED_COMMAND_SIMULATION_WITH_SYNTHETIC_ELAPSED_TIME; NOT_BROWSER_OR_NATURAL_PLAYER_ACCEPTANCE',commands,rows,complete:adventureJourneyComplete(state),valid:validate(state,data),saveBytes:Buffer.byteLength(encode(state,data))},null,2)+'\n');console.log('PASS: twelve-region command journey, real simulated combat outcomes, pickups/shrines/captures and reloads; '+commands+' commands.');
}catch(e){fs.writeFileSync(new URL('./command-journey.json',import.meta.url),JSON.stringify({status:'FAIL',scope:'ISOLATED_COMMAND_SIMULATION_WITH_SYNTHETIC_ELAPSED_TIME',commands,rows,error:e.stack},null,2)+'\n');console.error(e);process.exitCode=1;}
