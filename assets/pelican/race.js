// Keep the number of fish and hazards equal between runs. A new group is
// never more than one lane away, with at least 12 m to change lanes.
export function makeCourse(random = Math.random) {
  const course=[];
  let lane=0;
  for (let i=0;i<40;i++) {
    const previous=lane;
    if (i>0) {
      if (lane===0) lane=random()<.5 ? -1 : 1;
      else if (course[i-2]?.lane===lane || random()<.65) lane=0;
    }
    const x=12+i*25;
    const gold=i%2===1;
    // The only on-route obstacle sits under a gold fish, so the same
    // jump clears both. All other barriers leave the whole fish lane free.
    let obstacle=null;
    if (i%4===3) obstacle={type:'sand', x:x+12, lane};
    else if (i>=2 && i%2===0) {
      const other=lane!==previous ? previous : 0;
      obstacle={type:random()<.5?'barrier':'crab', x:x+2+random()*5, lane:other};
    }
    course.push({x,lane,gold,obstacle});
  }
  return course;
}

export function multiplier(chain) {
  return chain>=15 ? 5 : chain>=8 ? 3 : chain>=4 ? 2 : 1;
}

export function stars(score) {
  return score>=400 ? 3 : score>=160 ? 2 : 1;
}

const bestKey='sansheng.pelican.best';
const historyKey='sansheng.pelican.history';
export function loadRecords() {
  const records={best:0,fastest:0,recent:[]};
  try {
    records.best=Number(localStorage.getItem(bestKey)) || 0;
    const saved=JSON.parse(localStorage.getItem(historyKey));
    if (saved?.fastest>0 && Array.isArray(saved.recent)) {
      records.fastest=saved.fastest;
      records.recent=saved.recent.slice(0,5);
    }
  } catch { /* Storage is optional in private browsing. */ }
  return records;
}

export function saveRide(records,ride) {
  records.best=Math.max(records.best,ride.score);
  records.fastest=Math.min(records.fastest || Infinity,ride.seconds);
  records.recent=[ride,...records.recent].slice(0,5);
  try {
    localStorage.setItem(bestKey,String(records.best));
    localStorage.setItem(historyKey,JSON.stringify(records));
    return true;
  } catch {
    return false;
  }
}

// Offer a pair halfway across the 13 m gap between two schools. Both
// options are at most one lane from the previous and the next fish.
export function makeOffers(course,random=Math.random) {
  const types=['magnet','shield','turbo'];
  const offset=Math.floor(random()*types.length);
  const offers=[];
  for(let i=2;i<course.length-3;i+=3) {
    const {lane,x}=course[i];
    const next=course[i+1].lane;
    const alternate=lane===next ? 0 : next;
    const lanes=[lane,alternate].sort((a,b)=>a-b);
    const first=(offers.length+offset)%types.length;
    const pair=[types[first],types[(first+1)%types.length]];
    if(random()<.5) pair.reverse();
    offers.push({x:x+18.5,choices:lanes.map((lane,k)=>({lane,type:pair[k]}))});
  }
  return offers;
}
