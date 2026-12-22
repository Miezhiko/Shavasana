const assert=require('node:assert/strict')
const fs=require('node:fs')
eval(fs.readFileSync('android/assets/domain.js','utf8')+`
// https://aa.usno.navy.mil/api/moon/phases/year?year=2026
assert.equal(moonPhase(Date.UTC(2026,11,17,5,42)).name,"Первая четверть")
assert.equal(moonPhase(Date.UTC(2026,11,24,1,28)).name,"Полнолуние")
assert.equal(moonPhase(Date.UTC(2026,11,30,18,59)).name,"Последняя четверть")
assert.equal(breathFrame(defaultBreath,0).size,0)
assert.equal(breathFrame(defaultBreath,4).phase,1)
assert.equal(breathFrame(defaultBreath,5).holdLeft,0.5)
assert.equal(breathFrame(defaultBreath,6).phase,2)
assert.equal(breathFrame(defaultBreath,12).cycle,2)
assert.equal(breathFrame(defaultBreath,60),null)
assert.equal(breathFrame({...defaultBreath,hold:0},4).phase,2)
assert(!validBreath({...defaultBreath,inhale:0}))
const pool=initial().exercises
const copy=parseExercises(JSON.stringify(pool.map(portable)))
assert.deepEqual(copy.map(portable),pool.map(portable))
const incomplete=portable(pool[0])
delete incomplete.description
const downloaded=parseExercises(JSON.stringify([incomplete]))[0]
assert.equal(downloaded.description,"")
assert(downloaded.imported && !downloaded.is_custom)
assert.equal(additions(pool,copy).length,0)
assert.equal(additions([],copy.concat(copy)).length,pool.length)
assert.throws(()=>parseExercises(JSON.stringify([portable(pool[0]),{}])))
assert.equal(total([{v:8,reps:true,both:true}]),184)
for(let minutes=5;minutes<=60;minutes++){
 let seconds=minutes*(minutes<=10?60:20)
 for(let b=0;b<3;b++){
  let list=pick(pool,b,seconds,3)
  assert.equal(total(list),seconds+120)
  assert(list.every(e=>e.b===b))
 }
}
const forced=[pool[0],pool[8],pool[16]]
forced.forEach(e=>e.required=true)
for(let minutes of [5,10,11,60]){
 const groups=generateBlocks(pool,minutes,7)
 for(const e of forced)assert.equal(groups[e.b].filter(x=>x===e).length,1)
 assert(total(groups.flat(),0)<=minutes*60)
}
const long={...pool[8],v:200,both:true,reps:false}
assert.deepEqual(generateBlocks([...pool.slice(1,8),long],5,0).flat(),[long])
pool[0].blocked=true
assert(!pick(pool,0,300,0).includes(pool[0]))
assert.deepEqual(pick([],1,300,0),[])
let history=[0,0,1,2,7,8].map(day=>({day}))
assert.equal(streak(history,9),2)
assert.equal(streak(history,10),0)
assert(progress({start:0,weeks:2,target:2},history,8).done)
assert(progress({start:0,weeks:2,target:5},history,8).failed)
`)
console.log('domain OK')
