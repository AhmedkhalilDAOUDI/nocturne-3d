// Every guest and object must be reachable on foot from the lounge, through the doorways.
const test=require('node:test'), assert=require('node:assert');
Object.assign(globalThis,require('../src/3d/mesh.js'));
const House=require('../src/3d/house.js');
const start=House.rooms.lounge.start.slice(0,2);
test('all spots are reachable on foot',()=>{
  assert.equal(House.spots.length,22);
  for(const s of House.spots) {
    assert.ok(House.free(...s.stand),`${s.room}/${s.id} stand point is blocked`);
    assert.equal(House.roomAt(...s.stand),s.room);
    const way=House.path(start,s.stand);
    assert.ok(way,`${s.room}/${s.id} cannot be reached`);
    let p=start;for(const q of way){assert.ok(House.clear(p,q),`${s.id}: the route crosses furniture`);p=q;}
    assert.ok(Math.hypot(p[0]-s.stand[0],p[1]-s.stand[1])<.01);
  }
});
test('each room has a free starting point and an open doorway loop',()=>{
  for(const id of House.order){const at=House.rooms[id].start.slice(0,2);assert.ok(House.free(...at),id);assert.ok(House.path(start,at),id);}
  assert.equal(House.free(-11.5,13),false);
  assert.equal(House.path(start,[60,60]),null);
});
