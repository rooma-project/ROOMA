/* ROOMA frontend regression checks. Run from repository root: node rooma-regression.cjs
   Does not read .env, connect to Supabase, modify source or browser storage. */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const cp = require('node:child_process');
const root = process.cwd();
const lib = path.join(root, 'src', 'lib');
const modules = ['calendarDate','exchangePlan','groupPlan','backupPlan','rentalPlan','viewingPlan','trustPlan','householdPlan'];
const temp = fs.mkdtempSync(path.join(os.tmpdir(),'rooma-regression-'));
let passed=0, failed=0;
function test(name, fn){try{fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.error('FAIL '+name+': '+e.message);}}
try {
  const compiler = process.env.ROOMA_TEST_TSC || require.resolve('typescript/bin/tsc',{paths:[root]});
  const inputs = modules.map(n=>path.join(lib,n+'.ts'));
  for (const file of inputs) if(!fs.existsSync(file)) throw new Error('Missing: '+file);
  cp.execFileSync(process.execPath,[compiler,'--strict','--skipLibCheck','--target','ES2022','--module','commonjs','--lib','ES2022,DOM','--rootDir',lib,'--outDir',temp,...inputs],{cwd:root,stdio:'inherit'});
  const load=n=>require(path.join(temp,n+'.js'));
  const c=load('calendarDate'),e=load('exchangePlan'),g=load('groupPlan'),b=load('backupPlan'),r=load('rentalPlan'),v=load('viewingPlan'),t=load('trustPlan'),h=load('householdPlan');
  const dates={start:'2027-03-01',end:'2027-08-01'};
  const plan={...e.blankExchangePlan(),city:'Berlin, Germany',university:'Example University',dates,budget:'700',currency:'EUR',buddy:true};
  const group={...g.blankGroup(),name:'QA household',city:plan.city,currency:plan.currency,dates,capacity:4,monthlyCost:2100,members:[{id:'a',name:'A',budget:700},{id:'b',name:'B',budget:650},{id:'c',name:'C',budget:750}]};
  const base=h.householdFromGroup(group);
  const ids=['a','b','c'];
  const sum=o=>Object.values(o).reduce((x,y)=>x+y,0);
  test('Leap day valid / invalid',()=>{assert.ok(c.parseCalendarDate('2028-02-29'));assert.equal(c.parseCalendarDate('2027-02-29'),null);});
  test('Invalid calendar day',()=>assert.equal(c.parseCalendarDate('2027-04-31'),null));
  test('Date overlap and checkout boundary',()=>{assert.equal(e.overlapNights(dates,{start:'2027-04-01',end:'2027-08-01'}),122);assert.equal(e.overlapNights(dates,{start:'2027-08-01',end:'2027-08-03'}),0);});
  test('Exchange plan roundtrip',()=>{assert.ok(e.validExchangePlan(plan));assert.deepEqual(e.readExchangePlan(JSON.stringify(plan)),plan);});
  test('Exchange estimate',()=>assert.equal(e.estimateStay(plan),700*153/30));
  test('Group roundtrip',()=>{assert.ok(g.validGroup(group));assert.deepEqual(g.readGroup(JSON.stringify(group)),group);});
  test('Group decimal validation',()=>{assert.equal(g.parseAmount('123,45'),123.45);for(const x of ['','-1','1.234','1e3'])assert.equal(g.parseAmount(x),null);});
  test('Group individual budget constraint',()=>{const s=g.groupBudget(group,2100);assert.equal(s.total,2100);assert.equal(s.perPerson,700);assert.equal(s.affordable,false);});
  test('Group capacity',()=>{const full=g.addMember(group,{id:'d',name:'D',budget:800});assert.ok(full);assert.equal(g.addMember(full,{id:'e',name:'E',budget:1000}),null);});
  test('One vote per member and room',()=>{const saved=g.toggleRoom(group,1);const yes=g.castVote(saved,'a',1,'yes');const no=g.castVote(yes,'a',1,'no');assert.equal(no.votes.length,1);assert.equal(no.votes[0].choice,'no');assert.equal(g.removeMember(no,'a').votes.length,0);});
  test('Departure is a scenario, not deletion',()=>{const scenario={...b.blankBackup(group),kind:'departure',memberId:'b',dates:{start:'2027-04-01',end:dates.end}};const impact=b.backupImpact(group,scenario);assert.equal(impact.remaining.length,2);assert.equal(group.members.length,3);assert.equal(impact.after,1050);});
  test('Backup scope invalidation',()=>{const scenario=b.blankBackup(group);assert.equal(b.validBackup({...group,city:'Paris'},scenario),false);});
  test('Blocked stay rejected',()=>{assert.equal(r.validStay({...r.emptyRentalDraft(),dates,blocked:[{start:'2027-04-01',end:'2027-04-03'}]}),false);});
  test('Rental cost separate deposit',()=>{const result=r.rentalCost({...r.emptyRentalDraft(),dates:{start:'2027-03-01',end:'2027-03-31'}},15000,1500,15000);assert.equal(result.nights,30);assert.equal(result.total,31500);});
  const now=new Date('2026-12-01T09:00:00Z');const slot={date:'2027-01-10',time:'14:30',mode:'online'};
  const pending=v.transitionViewing(null,'student',{type:'request',slot},now);
  const proposed=v.transitionViewing(pending,'host',{type:'propose',slot:{...slot,time:'15:00'}},now);
  test('Viewing request role and status',()=>{assert.equal(pending.status,'pending');assert.equal(v.transitionViewing(null,'host',{type:'request',slot},now),null);assert.equal(v.transitionViewing(pending,'student',{type:'approve'},now),null);});
  test('Counterproposal needs student acceptance',()=>{assert.equal(proposed.status,'proposed');assert.equal(v.transitionViewing(proposed,'host',{type:'approve'},now),null);assert.equal(v.transitionViewing(proposed,'student',{type:'accept'},now).status,'confirmed');});
  test('Cancel and past slot',()=>{assert.equal(v.transitionViewing(pending,'host',{type:'cancel'},now).status,'cancelled');assert.equal(v.futureSlot({...slot,date:'2026-12-01',time:'11:00'},now),false);});
  test('Availability overlap merge',()=>{assert.deepEqual(v.addAvailability([{start:'2027-01-01',end:'2027-01-05'}],{start:'2027-01-04',end:'2027-01-08'}),[{start:'2027-01-01',end:'2027-01-08'}]);});
  test('Review skips unexperienced category',()=>{assert.deepEqual(t.reviewSummary({light:5,noise:0,clean:3},'room'),{count:2,average:4});});
  test('Review category separation',()=>assert.deepEqual(t.reviewSummary({light:5,respect:4},'roommate'),{count:1,average:4}));
  test('Verification is not granted by malformed values',()=>assert.deepEqual(t.parseChecklist('[true,1,"true"]'),[true,false,false]));
  test('Household snapshot independence',()=>{assert.ok(base);assert.equal(base.members.length,3);assert.equal(h.householdFromGroup(g.removeMember(group,'b')).members.length,2);assert.equal(base.members.length,3);});
  test('Exact / percentage validation',()=>{assert.deepEqual(h.calculateSplit(120000,ids,'exact',{a:'600',b:'350',c:'250'}),{a:60000,b:35000,c:25000});assert.equal(h.calculateSplit(120000,ids,'percent',{a:'50',b:'30',c:'19'}),null);});
  test('Shares / adjustments preserve total',()=>{assert.deepEqual(h.calculateSplit(120000,ids,'shares',{a:'2',b:'1',c:'1'}),{a:60000,b:30000,c:30000});assert.equal(sum(h.calculateSplit(120000,ids,'adjustment',{a:'150',b:'0',c:'-150'})),120000);});
  test('Rounding preserves each minor unit',()=>{for(let n=1;n<=500;n++)assert.equal(sum(h.calculateSplit(n,ids,'equal',{})),n);});
  const expense={id:'expense-1',title:'Rent',date:'2027-03-01',cents:120000,payer:'a',participants:ids,allocations:{a:60000,b:35000,c:25000},paid:{a:90000,b:30000,c:0},mode:'exact'};
  const booked=h.addExpense(base,expense);
  test('Multiple payers preserve net zero',()=>{assert.ok(booked);assert.equal(h.householdBalance(booked).balances.reduce((a,x)=>a+x.cents,0),0);assert.equal(h.householdBalance(booked).total,120000);});
  const transfer=h.suggestedSettlements(booked)[0];
  test('Partial settlement and overpayment',()=>{assert.equal(h.addSettlement(booked,{...transfer,id:'over',date:'2027-03-02',cents:1000000}),null);const next=h.addSettlement(booked,{...transfer,id:'partial',date:'2027-03-02',cents:100});assert.ok(next);assert.equal(next.expenses.length,1);assert.equal(next.settlements.length,1);assert.equal(h.householdBalance(next).balances.reduce((a,x)=>a+x.cents,0),0);});
  test('Full settlement and history persistence',()=>{let next=booked;for(const [i,p] of h.suggestedSettlements(booked).entries()){next=h.addSettlement(next,{...p,id:'pay-'+i,date:'2027-03-02'});assert.ok(next);}assert.ok(h.householdBalance(next).balances.every(x=>x.cents===0));assert.equal(next.expenses.length,1);assert.deepEqual(h.readHousehold(JSON.stringify(next)),next);});
  test('Rule changes clear approvals',()=>{let x=h.updateRules(base,'Quiet after 23:00');x=h.toggleAcceptance(x,'a');assert.equal(x.accepted.length,1);assert.deepEqual(h.updateRules(x,'Quiet after 22:00').accepted,[]);});
  test('Broken storage fails safely',()=>{assert.equal(h.readHousehold('{broken'),null);assert.deepEqual(g.readGroup('{broken'),g.blankGroup());assert.deepEqual(t.parseReports('{broken'),[]);assert.equal(v.readViewing('{broken'),null);});
  console.log(`\nROOMA: ${passed} passed, ${failed} failed.`);if(failed)process.exitCode=1;
} catch(e){console.error('ROOMA QA could not finish: '+e.message);process.exitCode=1;}
finally{fs.rmSync(temp,{recursive:true,force:true});}
