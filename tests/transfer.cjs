const fs = require("node:fs"),
  assert = require("node:assert/strict");
eval(
  ["domain", "transfer"]
    .map(x => fs.readFileSync("android/assets/" + x + ".js", "utf8"))
    .join("\n") +
    `
const source=initial(),dest=initial();
source.reminders=[{days:"alt",time:"08:00",plan:""},{days:"",time:"13:00",plan:""}];
const custom={...source.exercises[0],name:"Моя шея",id:uid(),is_custom:true,hint:"Медленно",required:true};
source.exercises.push(custom);
const plan={name:"Обед",id:uid(),reminderSlot:3,reminderTime:"13:15",list:[{...custom,v:17},source.exercises[3],{...custom,v:22}]};
source.plans.push(plan);
source.greeting="Секрет";
const file=practiceFile(plan,source.exercises,5);
assert(!/Секрет|13:15|required|reminderSlot/.test(JSON.stringify(file)));
const copied=readPractice(file,dest.exercises);
assert.equal(copied.added.length,1);
assert.equal(copied.plan.list[0].id,copied.plan.list[2].id);
assert.equal(copied.plan.list[1].id,dest.exercises[3].id);
assert.equal(copied.plan.shavasana,5);
assert.deepEqual(copied.plan.list.map(e=>e.v),[17,source.exercises[3].v,22]);
const profile=profileFile(source);
const read=()=>readProfile(JSON.parse(JSON.stringify(profile)));
assert.equal(read().nextReminderSlot,4);
assert.deepEqual(read().plans,source.plans);
assert.throws(()=>readPractice(profile,[]));
assert.throws(()=>readProfile(file));
profile.profile.plans[0].list[0].id=uid();
assert.throws(read);
`
);
console.log("transfer OK");
