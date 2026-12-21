const assert=require('node:assert/strict')
const fs=require('node:fs')
eval(fs.readFileSync('android/assets/domain.js','utf8')+`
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
