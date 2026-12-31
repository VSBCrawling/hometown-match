
{
const CATS=[["cash","Cash donation"],["goods","Goods & prizes"],["raffle","Raffle prize"],["venue","Venue or space"],["services","Services & skills"],["sponsor","Sponsorship"],["food","Food & drink"]];
const CN=Object.fromEntries(CATS);
const cap=t=>String(t||'').replace(/\b\w/g,c=>c.toUpperCase());
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'$'+Math.round(n).toLocaleString();
const uid4=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const today=new Date().toISOString().slice(0,10);
const catsOf=l=>(Array.isArray(l.cats)&&l.cats.length?l.cats:[l.cat]).filter(k=>CN[k]);
const safeUrl=u=>{u=String(u||'').trim();if(!u)return '';if(!/^https?:\/\//i.test(u))u='https://'+u;try{const x=new URL(u);return x.protocol==='https:'&&!/\s/.test(u)?x.href:''}catch{return ''}};
const tier=a=>a>=500?'gold':a>=100?'silver':'community';
let sb=null,LIST=[],PL=[],shiftN_={},db=null,me=null,owner=false,canWrite=false,posts={},pledges={},orgs={},joins={},signups={},openJoin=null,openTier=null,filterCat='',formKind='need',openPledge=null;
let chain=Promise.resolve();


const opts=CATS.map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
$('cat').innerHTML='<option value="">All kinds of help</option>'+opts;
$('fCat').innerHTML=opts;
const TPL={
  bingo:{title:'Basket Bingo Night',items:[['Gift baskets for prizes','goods',20],['Hall or room for about 120 people','venue',1],['Snacks and drinks','food',1],['Game sponsors','sponsor',3]],jobs:[['Sell bingo cards','6:30 to 7:30 PM',3],['Call numbers','7:00 to 9:00 PM',2],['Set up and clean up','5:30 PM and 9:00 PM',4]],perks:'Your business named on the basket tag and called out when it is won, plus a spot on the thank-you wall.'},
  gameday:{title:'Warriors Day',items:[['Food vendors','food',4],['Gift baskets for the raffle','raffle',10],['Banner sponsors','sponsor',5],['Cash donations','cash',1]],jobs:[['Raffle table','10 AM to 12 PM',2],['Concession stand','11 AM to 2 PM',4],['Set up and clean up','9 AM and 3 PM',4]],perks:'Your business on a banner at the field, a shout-out over the speakers, and a spot on the thank-you wall.'},
  poker:{label:'Poker night',title:'Poker Night Fundraiser',items:[['Hall or room with tables','venue',1],['Gift baskets and prizes for top players','goods',8],['Food and drinks','food',1],['Table sponsors','sponsor',10],['Cash donations','cash',1]],jobs:[['Check-in and registration','6:00 to 7:00 PM',2],['Dealers','7:00 to 11:00 PM',6],['Food and drink table','6:30 to 10:00 PM',3],['Set up and clean up','5:00 PM and 11:00 PM',4]],perks:'Your business name on a poker table sign, a thank-you announcement, and a spot on the thank-you wall.'},
  golf:{label:'Golf outing',title:'Charity Golf Outing',items:[['Hole sponsors','sponsor',18],['Prizes for longest drive and closest to the pin','goods',6],['Lunch or dinner for golfers','food',1],['Raffle baskets','raffle',10],['Cash donations','cash',1]],jobs:[['Golfer check-in','7:00 to 9:00 AM',3],['Hole contests','9:00 AM to 2:00 PM',4],['Raffle table','12:00 to 4:00 PM',2]],perks:'Your sign on a hole all day, your name in the program, and a spot on the thank-you wall.'},
  run:{label:'5K or fun run',title:'Community 5K Fun Run',items:[['Shirt sponsors (logo on race shirts)','sponsor',10],['Water and snacks for runners','food',1],['Prizes for age-group winners','goods',12],['Printing for bibs and signs','services',1],['Cash donations','cash',1]],jobs:[['Registration and bib pickup','7:00 to 8:00 AM',4],['Water stations','8:00 to 10:00 AM',6],['Course marshals','8:00 to 10:00 AM',8],['Finish line and timing','8:00 to 10:30 AM',3]],perks:'Your logo on the race shirt, a sign at the finish line, and a spot on the thank-you wall.'},
  soccer:{label:'Soccer tournament',title:'Youth Soccer Tournament',items:[['Title sponsor (name on the tournament, shirts and banners)','sponsor',1],['Field sponsors (your banner and name on a field all weekend)','sponsor',8],['Shirt sponsors (logo on player and volunteer shirts)','sponsor',6],['Medals and trophies for winning teams','goods',1],['Food for the concession stand','food',1],['Water, ice and sports drinks','food',1],['Lunch for referees and volunteers','food',2],['Athletic trainer or first aid coverage','services',1],['Printing for schedules, banners and field signs','services',1],['Raffle baskets','raffle',10],['Cash donations','cash',1]],jobs:[['Team check-in (roster and player cards)','7:00 to 10:00 AM',3],['Field marshals (16+, one per field)','8:00 AM to 12:30 PM',8],['Field marshals (16+, one per field)','12:30 to 5:00 PM',8],['Scores and results table','8:00 AM to 5:00 PM',2],['Concession stand (16+)','8:00 AM to 12:30 PM',4],['Concession stand (16+)','12:30 to 5:00 PM',4],['Parking','7:00 to 10:00 AM',4],['Referee hospitality (water, ice, lunch)','8:00 AM to 4:00 PM',2],['Raffle and merchandise table','9:00 AM to 3:00 PM',2],['Field setup (goals, nets, corner flags)','6:00 to 8:00 AM',8],['Clean up and trash patrol','4:00 to 6:00 PM',8],['Awards and photos','After the final games',2]],perks:'Your banner on a field all weekend, your logo on the tournament shirt and schedule, a thank-you over the speakers, and a spot on the thank-you wall.'},
  dinner:{label:'Spaghetti dinner',title:'Spaghetti Dinner Night',items:[['Pasta, sauce and bread','food',1],['Desserts','food',4],['Hall or kitchen','venue',1],['Raffle baskets','raffle',8],['Paper goods and supplies','goods',1]],jobs:[['Cooks','3:00 to 7:00 PM',4],['Servers','5:00 to 8:00 PM',6],['Tickets and door','4:30 to 7:30 PM',2],['Clean up','7:30 to 9:00 PM',4]],perks:'Your business thanked on the menu and table cards, plus a spot on the thank-you wall.'},
  trivia:{label:'Trivia night',title:'Trivia Night',items:[['Hall or restaurant space','venue',1],['Prizes for winning teams','goods',6],['Snacks and drinks','food',1],['Round sponsors','sponsor',8]],jobs:[['Check-in','6:00 to 7:00 PM',2],['Score keepers','7:00 to 10:00 PM',3],['Set up and clean up','5:30 PM and 10:00 PM',3]],perks:'Your business named as a round sponsor during the night, and a spot on the thank-you wall.'},
  raffle:{label:'Gift basket raffle',title:'Gift Basket Raffle',items:[['Gift baskets','goods',30],['Gift cards','goods',15],['Printing for tickets and flyers','services',1],['Place to display baskets','venue',1]],jobs:[['Sell raffle tickets','Weekends before the drawing',6],['Basket display table','Day of the drawing',3],['Drawing and prize pickup','Drawing time',2]],perks:'Your business named on the basket tag and announced at the drawing, plus a spot on the thank-you wall.'},
  breakfast:{label:'Pancake breakfast',title:'Pancake Breakfast',items:[['Pancake mix, syrup and butter','food',1],['Coffee and juice','food',1],['Hall or kitchen','venue',1],['Raffle prizes','raffle',6]],jobs:[['Cooks','6:30 to 11:00 AM',4],['Servers','7:00 to 11:00 AM',4],['Tickets and door','7:00 to 11:00 AM',2],['Clean up','11:00 AM to 12:30 PM',4]],perks:'Your business thanked on the placemats or signs, and a spot on the thank-you wall.'},
  carwash:{label:'Car wash',title:'Charity Car Wash',items:[['Parking lot to host','venue',1],['Soap, sponges and towels','goods',1],['Water and snacks for volunteers','food',1],['Banner and sign printing','services',1]],jobs:[['Washers','9:00 AM to 12:00 PM',8],['Washers','12:00 to 3:00 PM',8],['Sign holders','9:00 AM to 3:00 PM',4],['Cash box','9:00 AM to 3:00 PM',2]],perks:'Your business thanked on our signs and social media, and a spot on the thank-you wall.'},
  bbq:{label:'Chicken BBQ',title:'Chicken BBQ Fundraiser',items:[['Chicken halves','food',300],['Sides and rolls','food',1],['Pits, grills or a cooking space','venue',1],['Takeout containers and supplies','goods',1],['Cash donations','cash',1]],jobs:[['Pit crew','6:00 AM to 12:00 PM',6],['Packing dinners','11:00 AM to 2:00 PM',6],['Ticket sales and pickup','11:00 AM to 2:00 PM',3]],perks:'Your business thanked on our signs and social media, and a spot on the thank-you wall.'},
  auction:{label:'Silent auction',title:'Silent Auction Night',items:[['Auction items and experiences','goods',25],['Gift cards','goods',15],['Venue','venue',1],['Appetizers and drinks','food',1],['Event sponsor','sponsor',2]],jobs:[['Check-in and bid numbers','6:00 to 7:00 PM',3],['Auction tables','6:00 to 9:00 PM',4],['Checkout','9:00 to 10:00 PM',3]],perks:'Your business named on the item card and auction program, and a spot on the thank-you wall.'},
  carnival:{label:'Community carnival or festival',title:'Community Carnival',items:[['Food vendors','food',6],['Game prizes','goods',20],['Ride or bounce house sponsor','sponsor',3],['Raffle baskets','raffle',10],['Tents, tables and chairs','venue',1]],jobs:[['Game booths','11:00 AM to 2:00 PM',8],['Game booths','2:00 to 5:00 PM',8],['Ticket booth','11:00 AM to 5:00 PM',2],['Set up and clean up','9:00 AM and 5:00 PM',8]],perks:'Your business on a banner at the carnival, a booth spot if you like, and a spot on the thank-you wall.'},
  blank:{label:'Blank event',title:'',items:[['','goods',1]],jobs:[],perks:''}};
TPL.bingo.label='Basket bingo';TPL.gameday.label='Game day (like Warriors Day)';
function addItemRow(name='',cat='goods',qty=1){const d=document.createElement('div');d.className='shrow';d.innerHTML=`<input aria-label="Item" maxlength="70" placeholder="e.g. Gift baskets" value="${esc(name)}"><select aria-label="Kind of help">${CATS.map(([k,v])=>`<option value="${k}"${k===cat?' selected':''}>${v}</option>`).join('')}</select><input aria-label="How many (0 for no limit)" title="How many you need. 0 = no limit" type="number" min="0" max="500" value="${esc(qty)}"><button type="button" class="ghost small" data-rmshift>Remove</button>`;$('fItems').appendChild(d)}
let HINT0=null;
function applyTpl(k){if(HINT0===null)HINT0=$('formHint').textContent;if(String(k).startsWith('copy:')){copyEvent(k.slice(5));return}$('formHint').textContent=HINT0;const t=TPL[k];if(!t)return;$('fEtype').value=k==='blank'?'':k;
  if(!$('fTitle').value.trim()||Object.values(TPL).some(x=>x.title===$('fTitle').value.trim()))$('fTitle').value=t.title;
  $('fItems').innerHTML='';t.items.forEach(i=>addItemRow(...i));
  $('fShifts').innerHTML='';t.jobs.forEach(j=>addShiftRow(...j));
  if(!$('fPerks').value.trim()||Object.values(TPL).some(x=>x.perks===$('fPerks').value.trim()))$('fPerks').value=t.perks}

const listings=()=>LIST;
const allPledges=()=>PL;
const pledgesFor=id=>allPledges().filter(p=>p.listingId===id&&p.state!=='declined');
const isMine=l=>!!me&&MANAGE.has(l.uid);
function friendly(m){m=String(m||'');
  if(/failed to fetch|networkerror|load failed|network request/i.test(m))return 'We couldn’t reach Hometown Match. Check your internet connection and try again.';
  if(/invalid login credentials/i.test(m))return 'That email and password don’t match. Try again, or use “Forgot password”.';
  if(/email not confirmed/i.test(m))return 'Please confirm your email first. Check your inbox for our message.';
  if(/rate limit|too many/i.test(m))return 'Too many tries in a row. Please wait a minute and try again.';
  if(/jwt|session (has )?expired|not authenticated|auth session missing/i.test(m))return 'Your session ended. Please sign in again.';
  if(/row-level security|permission denied|not allowed|violates row/i.test(m))return 'You don’t have permission to do that.';
  if(/duplicate key|already exists|unique constraint/i.test(m))return 'That already exists.';
  if(/violates check constraint|invalid input syntax|null value in column/i.test(m))return 'Something in the form isn’t right. Please check it and try again.';
  if(/payload too large|too large|exceeded the maximum/i.test(m))return 'That file is too large. Try a smaller one.';
  return m}
function status(msg){$('status').hidden=!msg;$('status').textContent=msg||''}

function render(){
  const L=listings(),P=allPledges();
  const open=L.filter(l=>l.status!=='done');
  const events=open.filter(l=>l.kind==='event'&&(l.eventDate||'')>=today);
  const needs=open.filter(l=>l.kind==='need'),offers=open.filter(l=>l.kind==='offer');
  $('fEvents').textContent=events.length;$('fNeeds').textContent=needs.length;$('fOffers').textContent=offers.length;
  $('fPledged').textContent=P.filter(p=>p.state!=='declined').reduce((s,p)=>s+Math.max(1,+p.qty||1),0);
  const seasons=open.filter(l=>l.kind==='season');
  const asking=[...needs,...events,...seasons];
  const cnt=(arr,k)=>arr.filter(l=>catsOf(l).includes(k)).length;
  const max=Math.max(1,...CATS.map(([k])=>Math.max(cnt(asking,k),cnt(offers,k))));
  $('bridge').innerHTML=CATS.map(([k,v])=>{const n=cnt(asking,k),o=cnt(offers,k);
    return `<div class="brow"><div class="bl"><i>${n||''}</i><div class="bar" style="width:${n/max*85}%"></div></div><button type="button" class="bmid${filterCat===k?' on':''}" data-cat="${k}">${v}</button><div class="br"><div class="bar" style="width:${o/max*85}%"></div><i>${o||''}</i></div></div>`}).join('');
  const q=$('q').value.trim().toLowerCase();
  const nearC=nearCenter(),nearMi=+$('near').value||0;
  const show=l=>(!filterCat||catsOf(l).includes(filterCat))&&(!nearMi||!nearC||(()=>{const d=listingMiles(l,nearC);return d!=null&&d<=nearMi})())&&(!q||[l.org,l.title,l.details,l.town,l.venue].join(' ').toLowerCase().includes(q));
  const sort=(a,b)=>(a.status==='done')-(b.status==='done')||b.createdAt-a.createdAt;
  // events
  const E=L.filter(l=>l.kind==='event'&&show(l)).sort((a,b)=>((a.eventDate||'')<today)-((b.eventDate||'')<today)||String(a.eventDate).localeCompare(String(b.eventDate)));
  $('evCount').textContent=E.length?E.length+(E.length===1?' event':' events'):'';
  $('events').innerHTML=E.length?E.map(eventCard).join(''):`<div class="empty">${L.some(l=>l.kind==='event')?'No events match your filters.':'No events yet. Planning a bingo night, fun run or raffle? Post it and list the help you need.'}</div>`;
  const SS=L.filter(l=>l.kind==='season'&&show(l)).sort(sort);
  $('seasons').innerHTML=SS.length?SS.map(seasonCard).join(''):`<div class="empty">${L.some(l=>l.kind==='season')?'No sponsorships match your filters.':'No season sponsorships yet. Teams and clubs: post your Gold, Silver and Bronze levels before the season starts.'}</div>`;
  // wall
  const byId=Object.fromEntries(L.map(l=>[l.id,l]));
  const lvl=p=>p.tierName?(/gold|platinum/i.test(p.tierName)?'gold':/silver/i.test(p.tierName)?'silver':/bronze/i.test(p.tierName)?'bronze':tier(+p.amount||0)):tier(+p.amount||0);
  const RK={gold:3,silver:2,bronze:1,community:0};
  const S=P.filter(p=>p.ad&&byId[p.listingId]&&(byId[p.listingId].confirmed||[]).includes(p.id)).sort((a,b)=>RK[lvl(b)]-RK[lvl(a)]||(+b.amount||0)-(+a.amount||0));
  $('wall').innerHTML=S.length?S.map(p=>{const t=lvl(p),u=safeUrl(p.website),l=byId[p.listingId];
    return `<div class="ad ${t}"><span class="tier">${p.tierName?esc(p.tierName)+' sponsor':t==='gold'?'Gold supporter':t==='silver'?'Silver supporter':'Community supporter'}</span><h3>${esc(p.org)}</h3>${p.tagline?`<p>${esc(p.tagline)}</p>`:''}${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u.replace(/^https:\/\/(www\.)?/,'').replace(/\/$/,''))}</a>`:''}<span class="note">${l.kind==='season'?'Sponsor of':'Supporting'} ${esc(l.title)}</span>${p.example?'<span class="ex">Example listing</span>':''}</div>`}).join(''):`<div class="empty full">No businesses on the thank-you wall yet. When a business pledges and asks to be featured, they appear here after the organizer confirms the gift.</div>`;
  // needs/offers
  const N=L.filter(l=>l.kind==='need'&&show(l)).sort(sort);
  $('nCount').textContent=N.length+(N.length===1?' listing':' listings');
  $('needs').innerHTML=N.length?N.map(card).join(''):`<div class="empty">${L.some(l=>l.kind==='need')?'No requests match your filters.':'No requests yet. Schools, teams and causes: tap Post a need for one-off help like uniforms, supplies or prizes.'}</div>`;
}

function pledgeList(l,ps){
  const mine=isMine(l);
  if(mine)ps=allPledges().filter(p=>p.listingId===l.id);
  else if(me)ps=ps.concat(allPledges().filter(p=>p.listingId===l.id&&p.uid===me&&p.state==='declined'));
  if(!ps.length)return '';
  const need=l.kind!=='offer';
  const badge=p=>p.state==='received'?'<span class="tag g">Received ✓</span>'+(isMine(l)&&THX[p.id]?' <span class="tag g">Thanked ✓</span>':''):p.state==='accepted'?'<span class="tag">Accepted</span>':p.state==='declined'?'<span class="tag x">Declined</span>':mine?'<span class="tag amb">Needs your answer</span>':'<span class="tag">Waiting for the organizer</span>';
  const todo=mine?ps.filter(p=>p.state==='pending').length:0;
  return `<div class="pl"><b>${ps.length} ${need?'pledge':'request'}${ps.length>1?'s':''}${todo?` · <span style="color:#b25e00">${todo} waiting for your answer</span>`:''}</b>${ps.map(p=>{
    const btn=(k,label,cls='ghost')=>`<button type="button" class="${cls} small" data-${k}="${esc(p.id)}">${label}</button>`;
    const mg=p.manual&&MGM[p.id],mtag=p.manual?` <span class="tag">Added by organizer${mine?(mg?.email?(mg.invited_at?' · invited to join':' · not invited yet'):' · no email'):''}</span>`:'';
    const acts=mine&&p.manual?(p.state==='received'?btn('unreceive','Undo received'):btn('received','Mark as received','bn'))+(mg&&mg.email&&!mg.invited_at?btn('giftinvite','Email invite to join'):'')+(mg&&!mg.email?btn('giftemail','Add email and invite'):'')+btn('giftlink','Link to a business on the site')+(mg?btn('giftaddr',mg.mail_line1?'Edit mailing address':'Add mailing address'):'')+btn('giftrm','Remove')+linkBox(p)+(mg&&ADDRP.has(p.id)?`<div class="gmatch" style="flex-basis:100%" data-gaddrfor="${esc(p.id)}"><b>Mailing address for ${esc(p.org)}</b>${addrFields(mg.mail_line1?{line1:mg.mail_line1,line2:mg.mail_line2,city:mg.mail_city,state:mg.mail_state,zip:mg.mail_zip}:null,{optional:true})}<div class="row" style="margin:4px 0 0"><button type="button" class="bn small" data-giftaddrsave="${esc(p.id)}">Save address</button><span class="err"></span></div></div>`:''):mine?(p.state==='pending'?btn('accept','Accept','bn')+btn('declinep','Decline'):p.state==='accepted'?btn('received','Mark as received','bn')+btn('declinep','Decline'):p.state==='received'?btn('unreceive','Undo received'):btn('undodecide','Undo decline'))
      :(me&&p.uid===me&&p.state!=='received'?btn('unpledge','Withdraw'):'');
    return `<div><b>${p.uid?`<a class="plink" href="#biz-${esc(p.uid)}">${esc(p.org)}</a>`:esc(p.org)}</b>${p.tierName?' · '+esc(p.tierName)+' level':''}${p.item?' · '+esc(p.item)+(+p.qty>1?' × '+(+p.qty):''):(!p.tierName&&p.cat&&CN[p.cat]?' · '+esc(CN[p.cat]):'')}${+p.amount&&(mine||(me&&p.uid===me))?' · '+money(p.amount):''} ${badge(p)}${mtag}${p.message?'<br>'+esc(p.message):''}<br><span class="note">${p.contact?'Contact: '+esc(p.contact):''}${p.ad&&!p.manual&&p.state!=='received'&&p.state!=='declined'?(p.contact?' · ':'')+'wants to be featured once received':''}</span>
    ${acts?`<div class="mine">${acts}</div>`:''}</div>`}).join('')}</div>`}

function ownerBtns(l){const mine=isMine(l),done=l.status==='done';
  return `<div class="mine">${mine&&!done&&l.kind!=='offer'?`<button type="button" class="bn small" data-goinvite="${esc(l.id)}">Invite businesses</button><button type="button" class="ghost small" data-giftopen="${esc(l.id)}" data-giftwhere="page">${openGift===l.id&&giftWhere==='page'?'Close':'Add a gift given offline'}</button>`:''}<button type="button" class="ghost small" data-share="${esc(l.id)}">Share</button><button type="button" class="ghost small" data-qr="${esc(l.id)}">QR code</button>${mine?`<button type="button" class="bn small" data-edit="${esc(l.id)}">Edit</button><button type="button" class="ghost small" data-done="${esc(l.id)}">${done?'Reopen':l.kind==='event'||l.kind==='season'?'Mark finished':'Mark fulfilled'}</button><button type="button" class="ghost small" data-del="${esc(l.id)}">Remove</button>`:canWrite?`<button type="button" class="ghost small" data-report="${esc(l.id)}">Report</button>`:''}</div>${mine&&openGift===l.id&&giftWhere==='page'?giftPanel(l):''}`}

function progress(l,ps){const wl=Array.isArray(l.items)&&l.items.length?l.items:null;
  if(wl){const lim=wl.filter(it=>+it.qty!==0),need=lim.reduce((s,it)=>s+Math.max(1,+it.qty||1),0),have=lim.reduce((s,it)=>s+Math.min(Math.max(1,+it.qty||1),ps.filter(p=>p.itemId===it.id).reduce((a,p)=>a+Math.max(1,+p.qty||1),0)),0),extra=ps.filter(p=>!p.itemId).length;
    if(!need)return ps.length?`<div class="note">${ps.length} gift${ps.length===1?'':'s'} pledged so far</div>`:'';
    return `<div class="prog"><div style="width:${Math.min(100,have/need*100)}%"></div></div><div class="note">${have} of ${need} wish-list item${need===1?'':'s'} pledged${extra?` · plus ${extra} other gift${extra===1?'':'s'}`:''}</div>`}
  return ps.length?`<div class="note">${ps.length} gift${ps.length===1?'':'s'} pledged so far</div>`:''}


// ── Countdown to each event (ticks every second) ────────────────────────────
function eventStart(l){if(!l.eventDate)return null;const m=String(l.time||'').trim().match(/^(\d{1,2}):(\d{2})\s*([ap])?\.?m?\.?$/i);let t=null;
  if(m){let h=+m[1];if(m[3]){h=h%12+(/p/i.test(m[3])?12:0)}if(h<24)t=String(h).padStart(2,'0')+':'+m[2]}
  const d=new Date(l.eventDate+'T'+(t||'00:00'));return isNaN(d)?null:{at:+d,timed:!!t}}
function cdText(at,timed,dl){const now=Date.now(),ms=at-now,end=timed?at+4*36e5:at+864e5;
  if(ms<=0)return now<end?[dl?'soon':'now',dl?'Last day to sign up!':timed?'Happening now!':'Today!']:null;
  const s=Math.floor(ms/1e3),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),sec=s%60;
  if(!timed){const days=Math.round((at-new Date(new Date().toDateString()))/864e5);if(dl)return [days<=7?'soon':'',`${days+1} days left to sign up`];return days<=1?['soon','Tomorrow!']:['',`${days} days to go`]}
  if(d>=1)return [d<2?'soon':'',`${d} day${d===1?'':'s'} ${h} hr${h===1?'':'s'} ${m} min to go`];
  return ['soon',`Starts in ${h?h+' hr'+(h===1?'':'s')+' ':''}${m} min ${String(sec).padStart(2,'0')} sec`]}
function countdown(l,small){const st=l.kind==='event'?eventStart(l):l.kind==='season'&&l.date?{at:+new Date(l.date+'T00:00'),timed:false,dl:true}:null;if(!st)return '';const r=cdText(st.at,st.timed,st.dl);if(!r)return '';
  return `<span class="cd${small?' sm':''} ${r[0]}" data-cd="${st.at}" data-timed="${st.timed?1:0}"${st.dl?' data-dl="1"':''}><svg viewBox="0 0 24 24" width="${small?13:16}" height="${small?13:16}" aria-hidden="true"><circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 9v4.5l3 2M9 2h6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg><span>${esc(r[1])}</span></span>`}
setInterval(()=>{document.querySelectorAll('.cd[data-cd]').forEach(el=>{const r=cdText(+el.dataset.cd,el.dataset.timed==='1',el.dataset.dl==='1');if(!r){el.remove();return}
  const t=el.lastElementChild;if(t.textContent!==r[1])t.textContent=r[1];el.classList.toggle('soon',r[0]==='soon');el.classList.toggle('now',r[0]==='now')})},1000);

function ring(have,need,label,sub){const p=need?Math.min(100,have/need*100):0,C=97.4;
  return `<div class="rng"><span class="rngc"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.5" class="rbg"/><circle cx="18" cy="18" r="15.5" class="rfg${p>=100?' full':''}" stroke-dasharray="${(p*C/100).toFixed(1)} ${C}" transform="rotate(-90 18 18)"/></svg><b>${have}/${need}</b></span><span class="rngt"><b>${label}</b><small>${sub}</small></span></div>`}
function evRings(l,ps){
  const wl=Array.isArray(l.items)&&l.items.length?l.items:null;let out='';
  if(wl){const lim=wl.filter(it=>+it.qty!==0),need=lim.reduce((s,it)=>s+Math.max(1,+it.qty||1),0),have=lim.reduce((s,it)=>s+Math.min(Math.max(1,+it.qty||1),ps.filter(p=>p.itemId===it.id).reduce((a,p)=>a+Math.max(1,+p.qty||1),0)),0);
    if(need)out+=ring(have,need,'Gifts','pledged')}
  const sh=Array.isArray(l.shifts)?l.shifts:[];
  if(sh.length){const cap=sh.reduce((a,s)=>a+Math.max(1,+s.spots||1),0),got=sh.reduce((a,s)=>a+Math.min(Math.max(1,+s.spots||1),Math.max(validSignups(l,s.id).length,shiftN(l.id,s.id))),0);out+=ring(got,cap,'Volunteers','signed up')}
  return out?`<div class="rngs">${out}</div>`:(ps.length?`<div class="note">${ps.length} gift${ps.length===1?'':'s'} pledged so far</div>`:'')}
const OPENEV=new Set();
const isOpenEv=l=>OPENEV.has(l.id)||openPledge===l.id||openGift===l.id||location.hash==='#l-'+l.id;
function eventCard(l){
  const ps=pledgesFor(l.id),d=new Date((l.eventDate||today)+'T12:00'),past=(l.eventDate||'')<today,done=l.status==='done'||past;
  const time=l.time?(/^\d{1,2}:\d{2}$/.test(l.time)?new Date('2000-01-01T'+l.time.padStart(5,'0')).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}):l.time):'';
  const covered=k=>ps.some(p=>p.cat===k);
  const wl=Array.isArray(l.items)&&l.items.length?l.items:null;
  const got=it=>ps.filter(p=>p.itemId===it.id).reduce((s,p)=>s+(Math.max(1,+p.qty||1)),0);
  const asks=wl?wl.map(it=>{const n=got(it),un=+it.qty===0,q=Math.max(1,+it.qty||1),ok=!un&&n>=q;return `<li class="${ok?'ok':''}"><i>${ok?'✓':''}</i><span>${esc(it.name)}${un?` <b class="slots">${n?n+' pledged · ':''}as many as you can</b>`:q>1||n?` <b class="slots${ok?' full':''}">${n} of ${q}</b>`:''}</span></li>`}).join(''):catsOf(l).map(k=>`<li class="${covered(k)?'ok':''}"><i>${covered(k)?'✓':''}</i><span>${esc(CN[k]||k)}${covered(k)?' (pledged)':''}</span></li>`).join('');
  const conf=l.confirmed||[];
  const thanks=ps.filter(p=>conf.includes(p.id)).map(p=>esc(p.org)).join(', ');
  const act=done?'':(canPledge()&&!isMine(l)?`<button type="button" class="bn small" data-pledge="${esc(l.id)}">Support this event</button>`:'');
  return `<article id="l-${esc(l.id)}" class="card ev${done?' done':''}"><div class="evside"><div class="date"><span>${d.toLocaleDateString(undefined,{month:'short'})}</span><b>${d.getDate()}</b><span>${d.toLocaleDateString(undefined,{weekday:'short'})}</span></div>${l.image_url?`<img class="evimg" src="${esc(l.image_url)}" alt="" loading="lazy">`:''}</div>
  <div><div class="meta"><span class="tag x">Event</span>${l.example?'<span class="tag">Example</span>':''}${past?'<span class="tag g">Finished</span>':''}<span>${esc(l.town)}</span>${time?`<span>${esc(time)}</span>`:''}<span>${l.venue?esc(l.venue):'Venue needed'}</span></div>
  <h3>${esc(l.title)}</h3><div class="org">${orgLink(l)}${isMine(l)?' <span class="note">(you)</span>':''}</div>${done?'':countdown(l)}${evRings(l,ps)}<div class="row evtop">${act}<button type="button" class="ghost small" data-evtoggle="${esc(l.id)}" aria-expanded="${isOpenEv(l)}">${isOpenEv(l)?'Hide details':'Details'}</button></div>
  <div class="evmore"${isOpenEv(l)?'':' hidden'}><div class="evgrid"><div>${l.details?`<p class="clamp" data-clamp>${esc(l.details)}</p>`:''}<div class="contact"><span class="note">Contact:</span> ${esc(l.contact)}</div>${docsHtml(l)}${thanks?`<div class="thanks"><b>Thank you:</b> ${thanks}</div>`:''}</div>
  <div><b style="font-size:14px">${wl?'Wish list':'Help needed'}</b><ul class="checklist">${asks}</ul>${l.perks?`<div class="perks"><b>What businesses get</b>${esc(l.perks)}</div>`:''}</div></div>
  ${volunteerSection(l,done)}${pledgeList(l,ps)}${openPledge===l.id?pledgeForm(l):''}${ownerBtns(l)}</div></div></article>`}

function seasonCard(l){
  const ps=pledgesFor(l.id),done=l.status==='done',conf=l.confirmed||[];
  const by=l.date?new Date(l.date+'T12:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'';
  const closed=done||(l.date&&l.date<today);
  const tiers=(Array.isArray(l.tiers)?l.tiers:[]).map(t=>{const tp=ps.filter(p=>p.tierId===t.id),n=tp.length,cap=+t.spots||0,full=cap&&n>=cap;
    const lv=/gold|platinum/i.test(t.name)?'gold':/silver/i.test(t.name)?'silver':/bronze/i.test(t.name)?'bronze':'';
    const names=tp.map(p=>esc(p.org)+(conf.includes(p.id)?' ✓':'')).join(', ');
    return `<div class="tc ${lv}"><h4>${esc(t.name)}</h4><div class="price">${money(+t.price||0)}</div>${t.benefits?`<p>${esc(t.benefits)}</p>`:''}<span class="slots${full?' full':''}">${cap?`${n} of ${cap} taken`:`${n} sponsor${n===1?'':'s'}`}</span>${names?`<div class="who">${names}</div>`:''}${!closed&&canPledge()&&!isMine(l)&&!full?`<button type="button" class="bs small" data-pledge="${esc(l.id)}" data-tier="${esc(t.id)}">Choose ${esc(t.name)}</button>`:''}</div>`}).join('');
  return `<article id="l-${esc(l.id)}" class="card ss${done?' done':''}"><div class="meta"><span class="tag x">Season sponsorship</span>${l.example?'<span class="tag">Example</span>':''}${done?'<span class="tag g">Finished</span>':''}<span>${esc(l.town)}</span>${l.season?`<span>${esc(l.season)}</span>`:''}${by?`<span>Sign up by ${esc(by)}</span>`:''}</div>
  ${l.image_url?`<img class="cimg" src="${esc(l.image_url)}" alt="" loading="lazy">`:''}<h3>${esc(l.title)}</h3><div class="org">${orgLink(l)}${isMine(l)?' <span class="note">(you)</span>':''}</div>${closed?'':countdown(l)}${l.details?`<p>${esc(l.details)}</p>`:''}${progress(l,ps)}<div class="contact"><span class="note">Contact:</span> ${esc(l.contact)}</div>${docsHtml(l)}
  <div class="tiers">${tiers}</div>${pledgeList(l,ps)}${openPledge===l.id?pledgeForm(l):''}${ownerBtns(l)}</article>`}

const isMember=o=>!!me&&(orgs[o]?.members||[]).includes(me);
const isDeclined=o=>!!me&&(orgs[o]?.declined||[]).includes(me);
const famName=(uid,o)=>{const j=(joins[uid]||[]).filter(x=>x.orgUid===o).pop();return j?j.family:'A family'};
const allSignups=(l,sid)=>Object.entries(signups).flatMap(([uid,items])=>items.filter(x=>x.eventId===l.id&&x.shiftId===sid).map(x=>({...x,uid})));
const validSignups=(l,sid)=>allSignups(l,sid).filter(x=>x.status!=='declined');
const shiftN=(lid,sid)=>shiftN_[lid+'|'+sid]||0;
function volunteerSection(l,done){
  if(me&&myRole==='business')return '';
  const shifts=Array.isArray(l.shifts)?l.shifts:[];
  const org=l.uid,mine=isMine(l),member=isMember(org);
  const requests=mine?[...new Map(Object.entries(joins).flatMap(([uid,items])=>items.filter(j=>j.orgUid===org).map(j=>[uid,{...j,uid}]))).values()].filter(j=>!(orgs[org]?.members||[]).includes(j.uid)&&!(orgs[org]?.declined||[]).includes(j.uid)):[];
  if(!shifts.length&&!requests.length)return '';
  const seeNames=mine||member;
  const jobs=shifts.map(s=>{const sa=allSignups(l,s.id),su=sa.filter(x=>x.status!=='declined'),n=Math.max(su.length,shiftN(l.id,s.id)),cap=Math.max(1,+s.spots||1),my=sa.find(x=>x.uid===me);
    const myTag=my?(my.status==='pending'?'<span class="tag amb">Waiting for approval</span>':my.status==='declined'?'<span class="tag x">Not needed this time</span>':'<span class="tag g">You’re on ✓</span>'):'';
    const btn=!done&&member&&canWrite?(my?`<button type="button" class="ghost small" data-unsign="${esc(s.id)}" data-eid="${esc(l.id)}">${my.status==='declined'?'Remove':'Cancel'}</button>`:n<cap?`<button type="button" class="bn small" data-sign="${esc(s.id)}" data-eid="${esc(l.id)}">Sign up</button>`:''):'';
    const who=mine?sa.map(x=>`<span class="suw">${esc(x.family)}${x.status==='pending'?` <span class="tag amb">Waiting</span><button type="button" class="bn small" data-sudo="${esc(x.id)}" data-ok="1">Approve</button><button type="button" class="ghost small" data-sudo="${esc(x.id)}" data-ok="0">Decline</button>`:x.status==='declined'?` <span class="tag x">Declined</span><button type="button" class="ghost small" data-sudo="${esc(x.id)}" data-ok="1">Approve instead</button>`:` <span class="tag g">Approved</span><button type="button" class="ghost small" data-sudo="${esc(x.id)}" data-ok="0">Decline</button>`}</span>`).join(''):su.map(x=>esc(x.family)+(x.status==='pending'?' (waiting)':'')).join(', ');
    return `<div class="job"><div><b>${esc(s.job)}</b>${s.time?` <span class="note">${esc(s.time)}</span>`:''}</div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${myTag}<span class="slots${n>=cap?' full':''}">${n} of ${cap}</span>${btn}</div>${seeNames&&(mine?sa:su).length?`<div class="who${mine?' whoorg':''}">${who}</div>`:''}</div>`}).join('');
  let gate='';
  if(mine){const mem=(orgs[org]?.members||[]);
    gate=`${requests.length?`<div style="margin-top:8px"><b style="font-size:14px">Families asking to join</b>${requests.map(j=>`<div class="req"><b>${esc(j.family)}</b>${j.phone?`<span class="note">${esc(j.phone)}</span>`:''}<button type="button" class="bn small" data-approve="${esc(j.uid)}">Approve</button><button type="button" class="ghost small" data-decline="${esc(j.uid)}">Decline</button></div>`).join('')}</div>`:''}
    <p class="note" style="margin:8px 0 0">${mem.length} approved ${mem.length===1?'family':'families'}${mem.length?': '+mem.map(u=>esc(famName(u,org))).join(', '):''}. Share this page with your families and ask them to tap "Ask to join".</p>`}
  else if(member)gate=`<p class="note" style="margin:8px 0 0">You're signed up as a family of ${esc(l.org)}.</p>`;
  else if(isDeclined(org))gate='';
  else if(me&&(joins[me]||[]).some(j=>j.orgUid===org))gate=`<p class="note" style="margin:8px 0 0">Your request to join is waiting for ${esc(l.org)} to approve it.</p>`;
  else if((!me||myRole==='family')&&!done)gate=openJoin===l.id?`<form class="panel event" data-jform="${esc(l.id)}" novalidate><div class="grid2"><label>Family name *<input name="family" maxlength="60" placeholder="e.g. The Garcia family"></label><label>Phone (optional)<input name="phone" maxlength="40"></label></div><div class="row"><button type="submit" class="bn small">Ask to join</button><button type="button" class="ghost small" data-canceljoin>Cancel</button><span class="err"></span></div></form>`:`<div class="row" style="margin-top:8px"><span class="note">Volunteering is for families of ${esc(l.org)}.</span><button type="button" class="ghost small" data-join="${esc(l.id)}">I'm a family member: ask to join</button></div>`;
  return `<div class="vol"><h4>Volunteer jobs <span class="note">(families only)</span></h4>${jobs}${gate}</div>`}

function card(l){
  const ps=pledgesFor(l.id),done=l.status==='done',need=l.kind==='need';
  const date=l.date?`<span>by ${esc(new Date(l.date+'T12:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}))}</span>`:'';
  const act=done?'':(canPledge()&&!isMine(l)&&need?`<button type="button" class="${need?'bn':'bo'} small" data-pledge="${esc(l.id)}">${need?'Pledge help':'Request this'}</button>`:'');
  return `<article id="l-${esc(l.id)}" class="card${done?' done':''}"><div class="meta"><span class="tag">${esc(CN[l.cat]||l.cat)}</span>${done?'<span class="tag g">Fulfilled</span>':''}<span>${esc(l.town)}</span>${date}</div>${l.image_url?`<img class="cimg" src="${esc(l.image_url)}" alt="" loading="lazy">`:''}<h3>${esc(l.title)}</h3><div class="org">${orgLink(l)}${isMine(l)?' <span class="note">(you)</span>':''}</div>${l.details?`<p>${esc(l.details)}</p>`:''}${need?progress(l,ps):(+l.amount>0?`<div class="note">Worth up to ${money(l.amount)}</div>`:'')}${need&&l.perks?`<div class="perks"><b>What businesses get</b>${esc(l.perks)}</div>`:''}<div class="contact"><span class="note">Contact:</span> ${esc(l.contact)}</div>${docsHtml(l)}${pledgeList(l,ps)}<div class="row">${act}</div>${openPledge===l.id?pledgeForm(l):''}${ownerBtns(l)}</article>`}

function pledgeForm(l){const need=l.kind!=='offer',cs=catsOf(l),season=l.kind==='season';
  const wl=Array.isArray(l.items)&&l.items.length?l.items:null;
  const pick=l.kind==='event'?(wl?`<label>What you're giving *<select name="wish">${wl.map(it=>`<option value="${esc(it.id)}">${esc(it.name)}</option>`).join('')}<option value="__other">Other</option></select></label><label class="othergift" hidden>What is it? *<input name="other" maxlength="80" placeholder="e.g. Gift card, raffle prize"></label><label>How many<input name="qty" type="number" min="1" max="500" value="1"></label>`:`<label>What you're giving *<select name="cat">${cs.map(k=>`<option value="${k}">${esc(CN[k]||k)}</option>`).join('')}<option value="__other">Other</option></select></label><label class="othergift" hidden>What is it? *<input name="other" maxlength="80" placeholder="e.g. Gift card, raffle prize"></label>`):'';
  const ad=need?`<label class="chk full"><input type="checkbox" name="ad" checked>Feature my business on the thank-you wall once the organizer confirms</label><label>Business tagline<input name="tagline" maxlength="90" placeholder="One line about your business"></label><label>Website (optional)<input name="website" maxlength="120" placeholder="yourbusiness.com" inputmode="url"></label>`:'';
  return `<form class="panel ${l.kind}" data-pform="${esc(l.id)}" novalidate><div class="grid2"><label>Your ${need?'business':'organization'} *<input name="org" maxlength="80"></label><label>Contact (email or phone) *<input name="contact" maxlength="120"></label>${season?`<label class="full">Sponsor level *<select name="tier">${(l.tiers||[]).map(t=>`<option value="${esc(t.id)}"${t.id===openTier?' selected':''}>${esc(t.name)} (${money(+t.price||0)})</option>`).join('')}</select></label>`:`${pick}<label>${need?'Value of your gift ($, optional, only the organizer sees it)':'Amount requested ($, optional)'}<input name="amount" type="number" min="0" step="1" inputmode="numeric"></label>`}<label class="full">Message<textarea name="message" rows="2" maxlength="600" placeholder="${need?'What you are giving. For a basket: what is in it and its value':'What you would use it for'}"></textarea></label>${need&&myRole==='business'&&MAIL_OK&&!MAIL[me]?`<div class="full"><b style="font-size:14px">Your business mailing address *</b><div class="note2" style="margin:2px 0 6px">So the organization can mail you a thank-you card. It isn’t shown publicly, and we only ask once.</div>${addrFields(null)}</div>`:''}${ad}</div><div class="row"><button type="submit" class="${need?'bn':'bo'} small">${need?'Send pledge':'Send request'}</button><button type="button" class="ghost small" data-cancelp>Cancel</button><span class="err"></span></div></form>`}

const HINTS={event:['Post an event','For a basket bingo, game day, raffle or dinner: list what you need from businesses, add volunteer jobs for your families, and say what businesses get in return.'],need:['Post a need','For charities, schools, clubs and fundraising teams: say what you are raising for.'],offer:['Post an offer','For local businesses: say what you can give.'],season:['Post sponsor levels','For a season or a whole year: set Gold, Silver and Bronze packages, what each one gets, and a sign-up deadline.']};
let editingId=null,fImgBlob,fImgCurrent=null,fDocs=[],fDocNew=[],fDocTouched=false;
const DOC_TYPES=['application/pdf','image/png','image/jpeg','image/webp'];
const kb=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
function docsHtml(l){const d=Array.isArray(l.docs)?l.docs.filter(x=>x&&/^https:\/\//.test(x.url||'')):[];if(!d.length)return '';
  return `<div class="docs"><span class="note">Flyers and documents</span>${d.map(x=>`<a class="doc" href="${esc(x.url)}" target="_blank" rel="noopener" title="${esc(x.name||'')}">${/pdf/.test(x.type||'')?'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/></svg>':'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="m4 18 5-5 4 4 3-3 4 4"/></svg>'} ${esc(x.label||x.name||'Document')}</a>`).join('')}</div>`}
const DOC_LABELS=['Flyer','Sponsor form','Registration form','Raffle rules','Menu','Schedule','Map and directions','Volunteer sign-up sheet','Donation form','Prize list'];
function guessLabel(n){n=String(n||'').toLowerCase();return /flyer|poster/.test(n)?'Flyer':/sponsor/.test(n)?'Sponsor form':/regist|entry/.test(n)?'Registration form':/raffle|rule/.test(n)?'Raffle rules':/menu/.test(n)?'Menu':/schedule|agenda/.test(n)?'Schedule':/map|direction/.test(n)?'Map and directions':/volunteer/.test(n)?'Volunteer sign-up sheet':/prize/.test(n)?'Prize list':''}
function showDocs(focusLast){const all=[...fDocs.map((d,i)=>({n:d.name,s:d.size,l:d.label||'',k:'o'+i})),...fDocNew.map((f,i)=>({n:f.file.name,s:f.file.size,l:f.label,k:'n'+i}))];
  $('fDocs').innerHTML=(all.length?`<datalist id="docLabels">${DOC_LABELS.map(x=>`<option value="${esc(x)}">`).join('')}</datalist>`:'')+all.map(d=>`<div class="docrow"><label class="doclabel">What is it?<input data-doclabel="${d.k}" list="docLabels" maxlength="40" placeholder="e.g. Flyer, Sponsor form" value="${esc(d.l)}"></label><span class="docfile"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L14 7"/></svg> ${esc(d.n)}${d.s?` <span class="note">${kb(d.s)}</span>`:''}</span><button type="button" class="linkbtn" data-docrm="${d.k}">Remove</button></div>`).join('');
  if(focusLast){const ins=[...$('fDocs').querySelectorAll('[data-doclabel^="n"]')],t=ins.find(i=>!i.value)||ins[ins.length-1];if(t){t.focus();if(t.value)t.select()}}
  $('fDocAdd').hidden=all.length>=5}
$('fDocIn').onchange=e=>{const fs=[...e.target.files];e.target.value='';let msg='';
  for(const f of fs){if(fDocs.length+fDocNew.length>=5){msg='Up to 5 files per post.';break}
    if(!DOC_TYPES.includes(f.type)){msg=f.name+': use a PDF or an image (PNG, JPG, WebP).';continue}
    if(f.size>10485760){msg=f.name+' is over 10 MB.';continue}fDocNew.push({file:f,label:guessLabel(f.name)});fDocTouched=true}
  $('fDocMsg').textContent=msg||(fs.length?'Say what each file is: that’s the name people see on the post.':'');$('fDocMsg').style.color=msg?'#b42318':'var(--muted)';showDocs(true)};
$('fDocs').addEventListener('input',e=>{const i=e.target.closest('[data-doclabel]');if(!i)return;const k=i.dataset.doclabel,n=+k.slice(1),v=i.value.trim().slice(0,40);if(k[0]==='o'){fDocs[n]={...fDocs[n],label:v}}else fDocNew[n].label=v;fDocTouched=true});
$('fDocs').onclick=e=>{const b=e.target.closest('[data-docrm]');if(!b)return;const k=b.dataset.docrm,i=+k.slice(1);(k[0]==='o'?fDocs:fDocNew).splice(i,1);fDocTouched=true;showDocs()};
function showFImg(u){$('fImgPrev').innerHTML=u?`<img src="${esc(u)}" alt="">`:'';}
function openForm(kind){editingId=null;fImgBlob=undefined;fImgCurrent=null;showFImg(null);fDocs=[];fDocNew=[];fDocTouched=false;$('fDocMsg').textContent='';showDocs();setTimeout(()=>{if(editingId)return;const last=LIST.filter(l=>l.uid===(ACT||me)).sort((a,b)=>b.createdAt-a.createdAt)[0];if(last&&!$('fOrg').value){$('fOrg').value=last.org;$('fTown').value=$('fTown').value||last.town;$('fContact').value=$('fContact').value||last.contact}else if(!$('fOrg').value&&ACT&&ACT!==me){$('fOrg').value=orgNameFor(ACT);$('fTown').value=$('fTown').value||ORGP[ACT]?.town||''}$('fOrg').dispatchEvent(new Event('change'))},0);$('fSubmit').textContent='Post';formKind=kind;const f=$('form');f.hidden=false;f.className='panel '+kind;
  [$('formTitle').textContent,$('formHint').textContent]=HINTS[kind];
  f.querySelectorAll('[data-only]').forEach(el=>el.hidden=!el.dataset.only.split(' ').includes(kind));
  $('fTitleLabel').textContent=kind==='event'?'Event name *':kind==='season'?'Program name *':'Headline *';
  $('fTitle').placeholder=kind==='season'?'e.g. Warriors 2027 Season Sponsors':'';
  $('fDateLabel').textContent=kind==='season'?'Sign up by (optional)':'Needed by (optional)';
  $('fTiers').innerHTML='';if(kind==='season'){const sv=(ORGP[ACT||me]?.levels||[]);if(sv.length)sv.forEach(t=>addTierRow(t.name,t.price,t.spots,t.benefits));else DEF_TIERS.forEach(t=>addTierRow(...t))}
  $('fAmt').closest('label').hidden=kind!=='offer';$('fAmtLabel').textContent=kind==='offer'?'Value of offer ($, optional)':kind==='event'||kind==='season'?'Fundraising goal ($, optional)':'Amount needed ($, optional)';
  $('fShifts').innerHTML='';$('fItems').innerHTML='';if(kind==='event'){fillTplOptions();$('fTpl').value='bingo';applyTpl('bingo')}
  $('fSubmit').className=kind==='offer'?'bo':'bn';$('fErr').textContent='';$('fOrg').focus()}
function addShiftRow(job='',time='',spots=2){const d=document.createElement('div');d.className='shrow';d.innerHTML=`<input aria-label="Job" maxlength="60" placeholder="Job" value="${esc(job)}"><input aria-label="Time" maxlength="40" placeholder="Time" value="${esc(time)}"><input aria-label="Spots" type="number" min="1" max="50" value="${esc(spots)}"><button type="button" class="ghost small" data-rmshift>Remove</button>`;$('fShifts').appendChild(d)}
$('addShift').onclick=()=>addShiftRow();
$('addItem').onclick=()=>addItemRow();
const DEF_TIERS=[['Gold',1000,2,'Logo on team shirts, a banner at every home game, and a Gold spot on the thank-you wall.'],['Silver',500,5,'A banner at home games, a shout-out at every game, and a Silver spot on the thank-you wall.'],['Bronze',250,0,'Your name in the season program and on the thank-you wall.']];
function addTierRow(name='',price='',spots=0,benefits=''){const d=document.createElement('div');d.className='tirow';d.innerHTML=`<input aria-label="Level name" maxlength="30" placeholder="Level name" value="${esc(name)}"><input aria-label="Price" type="number" min="0" step="1" placeholder="Price $" value="${esc(price)}"><input aria-label="Spots" type="number" min="0" max="500" value="${esc(spots)}"><button type="button" class="ghost small" data-rmtier>Remove</button><textarea aria-label="What this level gets" rows="2" maxlength="400" placeholder="What this level gets">${esc(benefits)}</textarea>`;$('fTiers').appendChild(d)}
$('addTier').onclick=()=>addTierRow();
$('fTpl').onchange=e=>applyTpl(e.target.value);
$('fCancel').onclick=()=>{$('form').hidden=true;editingId=null};
$('fImgRemove').onclick=()=>{fImgBlob=null;showFImg(null)};
$('fImg').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  try{const img=await createImageBitmap(f),s=Math.min(1,800/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);
    const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);fImgBlob=await new Promise(r=>c.toBlob(r,'image/jpeg',.9))||await new Promise(r=>c.toBlob(r,'image/png'));showFImg(URL.createObjectURL(fImgBlob))}
  catch{$('fErr').textContent='That image could not be read. Try a PNG or JPG.'}};
$('q').oninput=render;
$('cat').onchange=e=>{filterCat=e.target.value;render()};

// ── Supabase data layer ─────────────────────────────────────────────────────
let DEC={};
let rows={listings:[],pledges:[],confirmations:[],contacts:[],memberships:[],signups:[]};
function rebuild(){
  const conf=new Set(rows.confirmations.map(c=>c.pledge_id));
  const contacts=Object.fromEntries(rows.contacts.map(c=>[c.pledge_id,c.contact]));
  PL=rows.pledges.map(p=>({...p,state:conf.has(p.id)?'received':(DEC[p.id]||'pending'),uid:p.manual?'':p.owner,listingId:p.listing_id,itemId:p.item_id,tierId:p.tier_id,tierName:p.tier_name,contact:contacts[p.id]||'',createdAt:Date.parse(p.created_at)}));
  LIST=rows.listings.filter(r=>r.kind!=='offer').map(r=>({...r,uid:r.owner,eventDate:r.event_date||'',date:r.date||'',time:r.time||'',venue:r.venue||'',perks:r.perks||'',season:r.season||'',createdAt:Date.parse(r.created_at),
    items:Array.isArray(r.items)?r.items:[],shifts:Array.isArray(r.shifts)?r.shifts:[],tiers:Array.isArray(r.tiers)?r.tiers:[],
    confirmed:PL.filter(p=>p.listingId===r.id&&conf.has(p.id)).map(p=>p.id)}));
  for(const k in orgs)delete orgs[k];for(const k in joins)delete joins[k];for(const k in signups)delete signups[k];
  for(const m of rows.memberships){const o=orgs[m.org_owner]??={members:[],declined:[]};
    if(m.status==='approved')o.members.push(m.member);else if(m.status==='declined')o.declined.push(m.member);
    if(m.status!=='declined'||m.member!==me)(joins[m.member]??=[]).push({orgUid:m.org_owner,family:m.family,phone:m.phone||'',status:m.status});}
  for(const s of rows.signups)(signups[s.member]??=[]).push({id:s.id,eventId:s.listing_id,shiftId:s.shift_id,family:s.family,status:s.status||'approved'});
}
async function q(p){const {data,error}=await p;if(error)throw error;return data||[]}
let loading=null,again=false,loadedOnce=false;
async function loadAll(){
  if(loading){again=true;return loading}
  loading=(async()=>{try{
    const signed=!!me;
    const [L,P,C,K,M,S,N]=await Promise.all([
      q(sb.from('listings').select('*').order('created_at',{ascending:false}).limit(1000)),
      q(sb.from('pledges').select('*').limit(5000)),
      q(sb.from('confirmations').select('pledge_id').limit(5000)),
      signed?q(sb.from('pledge_contacts').select('*').limit(5000)):[],
      signed?q(sb.from('memberships').select('*').limit(2000)):[],
      signed?q(sb.from('signups').select('*').limit(5000)):[],
      q(sb.rpc('shift_counts'))]);
    rows={listings:L,pledges:P,confirmations:C,contacts:K,memberships:M,signups:S};
    try{DEC=Object.fromEntries((await q(sb.from('pledge_decisions').select('pledge_id,status').limit(5000))).map(d=>[d.pledge_id,d.status]))}catch{DEC={}}
    shiftN_=Object.fromEntries(N.map(r=>[r.listing_id+'|'+r.shift_id,+r.n]));
    rebuild();status('');
    if(!document.activeElement?.closest?.('[data-pform],[data-jform],[data-giftfor],[data-mailfor],[data-gaddrfor],[data-crqfor]'))render();
    try{INV=signed?await q(sb.from('invitations').select('*').limit(2000)):[]}catch{INV=[]}
    try{FI=signed&&myRole==='organizer'?await q(sb.from('family_invites').select('*').limit(2000)):[]}catch{FI=[]}
    try{IS_ADMIN=signed?((await sb.rpc('is_admin')).data===true):false}catch{IS_ADMIN=false}
    try{renderAuth()}catch{}
    try{ADM=IS_ADMIN?await q(sb.rpc('admin_organizers')):[];REPORTS=IS_ADMIN?await q(sb.from('reports').select('*').order('created_at',{ascending:false}).limit(200)):[]}catch{ADM=[];REPORTS=[]}
    try{OINV=IS_ADMIN?await q(sb.from('organizer_invites').select('*').order('created_at',{ascending:false}).limit(300)):[]}catch{OINV=[]}
    try{SUMOFF=signed?(await q(sb.from('summary_optout').select('user_id').eq('user_id',me))).length>0:null}catch{SUMOFF=null}
    try{THX=signed?Object.fromEntries((await q(sb.from('thank_yous').select('pledge_id,sent_at').limit(5000))).map(t=>[t.pledge_id,t.sent_at])):{}}catch{THX={}}
    try{HID=IS_ADMIN?Object.fromEntries((await q(sb.from('hidden_accounts').select('*'))).map(h=>[h.id,h])):{}}catch{HID={}}
    USERS_ERR='';try{USERS=IS_ADMIN?await q(sb.rpc('admin_users')):[]}catch(e){USERS=[];USERS_ERR=e?.message||String(e)}
    PEND_ERR='';try{PEND=!IS_ADMIN?[]:await q(sb.rpc('admin_pending_list')).catch(()=>q(sb.rpc('admin_pending_invites')))}catch(e){PEND=[];PEND_ERR=e?.message||String(e)}
    try{ORGPEND=me?await q(sb.rpc('org_pending_list')):[]}catch{ORGPEND=[]}
    try{REMS={};if(IS_ADMIN)for(const m of await q(sb.rpc('admin_invite_reminders')))REMS[m.kind+'|'+m.invite_id]=m}catch{REMS={}}
    try{ORGP=Object.fromEntries((await q(sb.from('org_profiles').select('*').limit(1000))).map(o=>[o.owner,o]))}catch{ORGP={}}
    try{TEAM=signed?await q(sb.from('co_organizers').select('*').limit(500)):[]}catch{TEAM=[]}
    try{ORGS=signed?await q(sb.from('organizations').select('*').eq('created_by',me).order('created_at')):[]}catch{ORGS=[]}
    setTeam();
    try{EI=signed?await q(sb.from('email_invites').select('*').limit(2000)):[]}catch{EI=[]}
    MAIL_OK=false;try{if(signed){MAIL=Object.fromEntries((await q(sb.from('mailing_addresses').select('*').limit(5000))).map(a=>[a.owner,a]));MAIL_OK=true}else MAIL={}}catch{MAIL={}}
    try{VSET=signed?Object.fromEntries((await q(sb.from('volunteer_settings').select('owner,auto_approve'))).map(v=>[v.owner,v.auto_approve])):null}catch{VSET=null}
    try{CSVP={};if(signed)for(const c of await q(sb.from('csv_purchases').select('*').limit(2000)))CSVP[c.listing_id]=c}catch{CSVP={}}
    try{CO={};if(signed)for(const o of await q(sb.from('card_orders').select('*').neq('status','canceled').order('created_at').limit(2000)))CO[o.listing_id]=o}catch{CO={}}
    try{MGM=signed?Object.fromEntries((await q(sb.from('manual_gifts').select('*').limit(5000))).map(g=>[g.pledge_id,g])):{}}catch{MGM={}}
    try{BPF=Object.fromEntries((await q(sb.from('business_profiles').select('*').limit(2000))).map(b=>[b.owner,b]))}catch{BPF={}}
    const firstRole=myRole===null;await loadPrefs();await loadRole();await loadApproval();if(goDash&&myRole){goDash=false;if(myRole==='organizer'&&(!location.hash||location.hash==='#top'))location.hash='#dash';if(myRole==='family'&&(!location.hash||location.hash==='#top')&&openVol().evs.length)setTimeout(()=>{location.hash='#volunteering';document.getElementById('volunteering')?.scrollIntoView({block:'start'})},300);if(myRole==='business'&&(!location.hash||location.hash==='#top')&&openInvites().length)setTimeout(()=>{location.hash='#invites';document.getElementById('invites')?.scrollIntoView({block:'start'})},300)}if(!loadedOnce){loadedOnce=true;routeBiz();routeListing();routeOrg();routeAuth()}
    if(myRole==='business'&&!claimedOnce){claimedOnce=true;try{const g=+(await q(sb.rpc('claim_manual_gifts')))||0;if(g>0){loadAll();status('Welcome! '+g+' gift'+(g>1?'s':'')+' an organizer recorded for your business '+(g>1?'are':'is')+' now in your account and count'+(g>1?'':'s')+' toward your trophy.')}}catch{}try{const n=await q(sb.rpc('claim_email_invites'));if(+n>0){loadAll();status('You have '+n+' new invitation'+(+n>1?'s':'')+' waiting below.')}}catch{}}
    if(myRole==='organizer'&&!claimedOnce){claimedOnce=true;try{const n=await q(sb.rpc('claim_co_organizer'));if(+n>0){loadAll();status('You\u2019ve joined the organizing team. The organization\u2019s fundraisers are now on your dashboard.')}}catch{}}
    if(myRole==='family'&&!claimedOnce){claimedOnce=true;try{const n=await q(sb.rpc('claim_family_invites'));if(+n>0){loadAll();status('You\u2019ve been added to '+(+n>1?n+' organizations':'your organization')+'. Pick a volunteer job below!')}}catch{}}if(!document.activeElement?.closest?.('[data-pform],[data-jform],[data-invpanel],[data-giftfor],[data-mailfor],[data-gaddrfor]'))render();if(firstRole&&myRole&&signed&&!tipShown){tipShown=true;roleTip()}tryDeep();
  }catch(err){status('The board could not be loaded: '+(err.message||'unknown error'))}
  finally{loading=null;if(again){again=false;loadAll()}}})();
  return loading;
}
let tick=null;const soon=()=>{clearTimeout(tick);tick=setTimeout(loadAll,400)};

function fail(err,el){const raw=err?.message||'';
  const m=/full/i.test(raw)?'That volunteer job is full.':/row-level security|permission/i.test(raw)?'You don’t have permission to do that.':/duplicate|unique/i.test(raw)?'You’ve already done that.':raw?'Could not save: '+raw:'Could not save. Check your connection and try again.';
  if(el)el.textContent=m;else status(m)}
async function act(fn){try{await fn();await loadAll()}catch(err){fail(err)}}

$('form').addEventListener('submit',async e=>{e.preventDefault();
  if(!me){openAuth();return}
  const v=id=>$(id).value.trim();
  const witems=[...$('fItems').querySelectorAll('.shrow')].map(r=>[r.querySelector('input'),r.querySelector('select'),r.querySelectorAll('input')[1],r]).filter(x=>x[0].value.trim()).map(([n,c,qq,r])=>({id:r.dataset.id||uid4(),name:n.value.trim(),cat:c.value,qty:qq.value.trim()===''?1:Math.min(500,Math.max(0,Math.round(+qq.value)||0))}));
  const asks=[...new Set(witems.flatMap(i=>i.cat==='raffle'?['raffle','raffle']:[i.cat]))];
  {const miss=[['fOrg','Organization name'],['fTown','Town or area'],['fTitle',formKind==='event'?'Event name':'Title'],['fContact','Contact']].filter(([id])=>!v(id));
    document.querySelectorAll('.missing').forEach(x=>x.classList.remove('missing'));
    if(miss.length){miss.forEach(([id])=>$(id).classList.add('missing'));$('fErr').textContent='Please fill in: '+miss.map(m=>m[1]).join(', ')+'.';const f=$(miss[0][0]);f.scrollIntoView({block:'center',behavior:'smooth'});setTimeout(()=>f.focus({preventScroll:true}),350);return}}
  const tiers=[...$('fTiers').querySelectorAll('.tirow')].map(r=>{const i=r.querySelectorAll('input');return {id:r.dataset.id||uid4(),name:i[0].value.trim(),price:Math.max(0,+i[1].value||0),spots:Math.max(0,+i[2].value||0),benefits:r.querySelector('textarea').value.trim()}}).filter(t=>t.name);
  if(formKind==='season'&&!tiers.length){$('fErr').textContent='Add at least one sponsor level.';return}
  if(formKind==='event'&&(!asks.length||!v('fEDate'))){$('fErr').textContent='Add the event date and at least one wish list item.';return}
  const row={owner:ACT||me,kind:formKind,org:v('fOrg'),town:v('fTown'),title:v('fTitle'),amount:Math.max(0,+$('fAmt').value||0),contact:v('fContact'),details:v('fDetails')};
  if(formKind==='event')Object.assign(row,{etype:$('fEtype').value||null,items:witems,shifts:[...$('fShifts').querySelectorAll('.shrow')].map(r=>[r.querySelectorAll('input'),r]).filter(([i])=>i[0].value.trim()).map(([i,r])=>({id:r.dataset.id||uid4(),job:i[0].value.trim(),time:i[1].value.trim(),spots:Math.min(50,Math.max(1,+i[2].value||1))})),cats:asks,cat:asks[0],event_date:v('fEDate'),time:v('fTime')||null,venue:v('fVenue')||null,perks:v('fPerks')||null});
  else if(formKind==='season')Object.assign(row,{tiers,season:v('fSeason')||null,date:v('fDate')||null,cats:['sponsor'],cat:'sponsor'});
  else Object.assign(row,{cat:$('fCat').value,cats:[$('fCat').value],date:v('fDate')||null,perks:formKind==='need'?(v('fPerks')||null):null});
  $('fSubmit').disabled=true;
  try{if(fImgBlob){const path=`${me}/${uid4()}.${fImgBlob.type==='image/png'?'png':fImgBlob.type==='image/jpeg'?'jpg':'webp'}`;const up=await sb.storage.from('event-images').upload(path,fImgBlob,{contentType:fImgBlob.type});if(up.error)throw up.error;row.image_url=sb.storage.from('event-images').getPublicUrl(path).data.publicUrl}
    else if(fImgBlob===null&&editingId)row.image_url=null;
    else if(!editingId&&fImgBlob===undefined&&fImgCurrent)row.image_url=fImgCurrent;}
  catch(err){$('fErr').textContent=/bucket|not found|row-level/i.test(err.message||'')?'Image uploads aren\u2019t switched on yet. Post without an image, or try again later.':'Could not upload the image: '+friendly(err.message||'');$('fSubmit').disabled=false;return}
  if(fDocTouched){try{const up=[];for(const {file:f,label} of fDocNew){const safe=f.name.replace(/[^A-Za-z0-9._-]+/g,'-').slice(-60);const path=`${me}/${uid4()}-${safe}`;
      const r=await sb.storage.from('event-docs').upload(path,f,{contentType:f.type});if(r.error)throw r.error;
      up.push({name:f.name.slice(0,80),label:label||null,url:sb.storage.from('event-docs').getPublicUrl(path).data.publicUrl,type:f.type,size:f.size})}
    row.docs=[...fDocs,...up];fDocNew=[];fDocs=row.docs}
  catch(err){$('fErr').textContent=/bucket|not found|row-level/i.test(err.message||'')?'Document uploads aren’t switched on yet (run supabase/event_docs.sql). Remove the files to post without them.':'Could not upload a document: '+friendly(err.message||'');$('fSubmit').disabled=false;return}}
  try{if(editingId){delete row.kind;delete row.owner;await q(sb.from('listings').update(row).eq('id',editingId))}else await q(sb.from('listings').insert(row));$('form').reset();$('form').hidden=true;const was=editingId;editingId=null;await loadAll();if(was){status('Your changes are saved.');document.getElementById('l-'+was)?.scrollIntoView({block:'start'})}}catch(err){fail(err,$('fErr'))}
  $('fSubmit').disabled=false;
});

document.addEventListener('click',async e=>{
  const t=e.target.closest('button');if(!t)return;
  if(t.id==='signIn'||t.id==='signUp'){openAuth(t.id==='signIn'?'in':'up');return}
  if(t.id==='signOut'){t.disabled=true;try{await Promise.race([sb.auth.signOut({scope:'local'}),new Promise(r=>setTimeout(r,3000))])}catch{}try{Object.keys(localStorage).filter(k=>/^sb-.*-auth-token/.test(k)).forEach(k=>localStorage.removeItem(k))}catch{}location.hash='';location.reload();return}
  if(t.dataset.open){if(!me){openAuth();return}if(myRole&&myRole!=='organizer'){status('Only organizer accounts can post fundraisers.');return}if(!canPost()){status(APPROVAL==='declined'?'Your organizer account wasn\u2019t approved. Write to hello@hometownmatch.org if you think this is a mistake.':'Your organizer account is waiting for approval. We\u2019ll email you as soon as you can post.');return}if(MAIL_OK&&!MAIL[ACT||me]){mailEdit=ACT||me;if(location.hash!=='#dash')location.hash='#dash';render();setTimeout(()=>{const m=document.querySelector('[data-mailfor]');if(m){m.scrollIntoView({block:'center',behavior:'smooth'});m.querySelector('[data-a1]')?.focus({preventScroll:true})}},150);status('First add your organization’s mailing address. It’s needed for thank-you cards.');return}openForm(t.dataset.open);return}
  if(t.dataset.cat){filterCat=filterCat===t.dataset.cat?'':t.dataset.cat;$('cat').value=filterCat;render();return}
  if(t.dataset.pledge){if(!me){try{localStorage.setItem('hm_intent',JSON.stringify({id:t.dataset.pledge,tier:t.dataset.tier||null,t:Date.now()}))}catch{}openAuth('up');const r=document.querySelector('input[name=aRole][value=business]');if(r)r.checked=true;return}const id=t.dataset.pledge,inCard=!!t.closest('#l-'+CSS.escape(id));openPledge=id;openTier=t.dataset.tier||null;render();
    if(!document.querySelector(`[data-pform="${id}"]`)){filterCat='';$('cat').value='';$('q').value='';render()}
    if(!inCard)setTimeout(()=>{const f=document.querySelector(`[data-pform="${id}"]`);if(f){f.scrollIntoView({block:'center',behavior:'smooth'});const s=f.querySelector('select,input:not([type=hidden])');s&&setTimeout(()=>s.focus({preventScroll:true}),400)}},80);return}
  if('cancelp' in t.dataset){openPledge=null;render();return}
  if('rmshift' in t.dataset){t.closest('.shrow').remove();return}
  if('rmtier' in t.dataset){t.closest('.tirow').remove();return}
  if(t.dataset.join){if(!me){openAuth();return}openJoin=t.dataset.join;render();return}
  if('canceljoin' in t.dataset){openJoin=null;render();return}
  if(t.dataset.done){const l=LIST.find(x=>x.id===t.dataset.done);if(l)act(()=>q(sb.from('listings').update({status:l.status==='done'?'open':'done'}).eq('id',l.id)));return}
  if(t.dataset.confirmP){const pid=t.dataset.confirmP,l=LIST.find(x=>x.id===t.dataset.lid);if(!l)return;
    act(()=>l.confirmed.includes(pid)?q(sb.from('confirmations').delete().eq('pledge_id',pid)):q(sb.from('confirmations').insert({pledge_id:pid})));return}
  if(t.dataset.del){if(t.dataset.sure!=='1'){t.dataset.sure='1';t.textContent='Tap again to remove';return}act(()=>q(sb.from('listings').delete().eq('id',t.dataset.del)));return}
  if(t.dataset.report){if(t.dataset.sure!=='1'){t.dataset.sure='1';t.textContent='Tap again to report this post';return}
    {const why=window.prompt('What\u2019s wrong with this post? (optional)','');if(why===null){t.dataset.sure='';t.textContent='Report';return}
    act(async()=>{await q(sb.from('reports').insert({listing_id:t.dataset.report,reason:(why.trim()||'No reason given').slice(0,500)}));status('Thanks. The Hometown Match team will review this post.')})};return}
  if(t.dataset.decline&&t.dataset.sure!=='1'){t.dataset.sure='1';t.textContent=t.textContent==='Remove'?'Tap again to remove':'Tap again to decline';return}
  if(t.dataset.approve||t.dataset.decline){const u=t.dataset.approve||t.dataset.decline;
    act(()=>q(sb.from('memberships').update({status:t.dataset.approve?'approved':'declined'}).eq('org_owner',ACT||me).eq('member',u)));return}
  if(t.dataset.sign){const l=LIST.find(x=>x.id===t.dataset.eid);if(!l)return;
    act(()=>q(sb.from('signups').insert({listing_id:l.id,shift_id:t.dataset.sign,family:famName(me,l.uid)})));return}
  if(t.dataset.unsign){act(()=>q(sb.from('signups').delete().eq('listing_id',t.dataset.eid).eq('shift_id',t.dataset.unsign).eq('member',me)));return}
  {const pid=t.dataset.accept||t.dataset.declinep||t.dataset.received||t.dataset.unreceive||t.dataset.undodecide;
   if(pid){const p=PL.find(x=>x.id===pid);if(!p)return;
    if(t.dataset.accept){act(()=>q(sb.from('pledge_decisions').upsert({pledge_id:pid,status:'accepted',decided_at:new Date().toISOString()},{onConflict:'pledge_id'})));return}
    if(t.dataset.declinep){if(t.dataset.sure!=='1'){t.dataset.sure='1';t.textContent='Tap again to decline';return}
      act(async()=>{if(p.state==='received')await q(sb.from('confirmations').delete().eq('pledge_id',pid));await q(sb.from('pledge_decisions').upsert({pledge_id:pid,status:'declined',decided_at:new Date().toISOString()},{onConflict:'pledge_id'}))});return}
    if(t.dataset.received){act(async()=>{if(p.state!=='accepted')await q(sb.from('pledge_decisions').upsert({pledge_id:pid,status:'accepted',decided_at:new Date().toISOString()},{onConflict:'pledge_id'}));await q(sb.from('confirmations').insert({pledge_id:pid}))});return}
    if(t.dataset.unreceive){act(()=>q(sb.from('confirmations').delete().eq('pledge_id',pid)));return}
    if(t.dataset.undodecide){act(()=>q(sb.from('pledge_decisions').delete().eq('pledge_id',pid)));return}}}
  if(t.dataset.unpledge){if(t.dataset.sure!=='1'){t.dataset.sure='1';t.textContent='Tap again to withdraw';return}act(()=>q(sb.from('pledges').delete().eq('id',t.dataset.unpledge)))}
});

document.addEventListener('input',e=>{if(e.target.classList&&e.target.classList.contains('missing')&&e.target.value.trim())e.target.classList.remove('missing')});
document.addEventListener('submit',async e=>{const f=e.target.closest('[data-jform]');if(!f)return;e.preventDefault();
  const fam=f.elements.family.value.trim(),ph=f.elements.phone.value.trim();if(!fam){f.querySelector('.err').textContent='Add your family name.';return}
  const l=LIST.find(x=>x.id===f.dataset.jform);if(!l)return;
  const jb=f.querySelector('button[type=submit]');if(jb.disabled)return;jb.disabled=true;
  try{await q(sb.from('memberships').insert({org_owner:l.uid,family:fam,phone:ph||null}));openJoin=null;document.activeElement?.blur?.();await loadAll();status(`Request sent. ${l.org} will approve it, then you can pick a volunteer job.`)}
  catch(err){jb.disabled=false;if(/duplicate|unique/i.test(err?.message||'')){openJoin=null;document.activeElement?.blur?.();await loadAll();status(`You’ve already asked to join ${l.org}. They’ll approve it, then you can pick a volunteer job.`)}else fail(err,f.querySelector('.err'))}
});
document.addEventListener('submit',async e=>{const f=e.target.closest('[data-pform]');if(!f)return;e.preventDefault();
  const g=n=>f.elements[n]?(f.elements[n].type==='checkbox'?f.elements[n].checked:f.elements[n].value.trim()):'';const er=f.querySelector('.err');
  if(!g('org')||!g('contact')){er.textContent='Add your name and contact.';return}
  if(g('website')&&!safeUrl(g('website'))){er.textContent='Check the website address.';return}
  const l=LIST.find(x=>x.id===f.dataset.pform);if(!l)return;
  const row={listing_id:l.id,org:g('org'),amount:Math.max(0,+g('amount')||0),message:g('message'),ad:!!g('ad'),tagline:g('tagline')||null,website:safeUrl(g('website'))||null,cat:g('cat')||l.cat};
  const oth=g('wish')==='__other'||g('cat')==='__other';
  if(oth){if(!g('other')){er.textContent='Say what you’re giving.';f.elements.other.focus();return}Object.assign(row,{cat:l.cat&&CN[l.cat]?l.cat:'goods',item:g('other'),item_id:null,qty:Math.min(500,Math.max(1,+g('qty')||1))})}
  else if(g('wish')){const it=l.items.find(i=>i.id===g('wish'));if(it)Object.assign(row,{item_id:it.id,item:it.name,cat:it.cat,qty:Math.min(500,Math.max(1,+g('qty')||1))})}
  if(l.kind==='season'){const tt=l.tiers.find(x=>x.id===g('tier'));if(!tt){er.textContent='Choose a level.';return}Object.assign(row,{tier_id:tt.id,tier_name:tt.name,amount:+tt.price||0,cat:'sponsor'})}
  const af=f.querySelector('[data-addrf]');let addr=null;if(af){const r=readAddr(af);if(r.err){er.textContent=r.err;return}addr=r.val}
  const btn=f.querySelector('button[type=submit]');btn.disabled=true;
  try{if(addr)await saveMail(me,addr);const id=crypto.randomUUID();await q(sb.from('pledges').insert({id,...row}));await q(sb.from('pledge_contacts').insert({pledge_id:id,contact:g('contact')}));openPledge=null;document.activeElement?.blur?.();await loadAll()}
  catch(err){fail(err,er);btn.disabled=false}
});


// ── Business alerts and one-tap pledges ─────────────────────────────────────
let myPrefs=null,deep=null;
const normPhone=t=>{let d=String(t||'').replace(/\D/g,'');if(d.length===10)d='1'+d;return /^[0-9]{11,15}$/.test(d)?d:''};
const fmtPhone=d=>{d=String(d);return d.length===11&&d[0]==='1'?`(${d.slice(1,4)}) ${d.slice(4,7)}-${d.slice(7)}`:'+'+d};
$('pCats').innerHTML=CATS.map(([k,v])=>`<label class="chk"><input type="checkbox" value="${k}">${v}</label>`).join('');
async function loadPrefs(){myPrefs=null;if(!me)return;try{myPrefs=(await q(sb.from('business_prefs').select('*').eq('owner',me)))[0]||null}catch{myPrefs=null}
  $('prefsState').textContent=myPrefs?(myPrefs.alerts?'Alerts are on for '+myPrefs.email+(myPrefs.sms&&myPrefs.phone?' and '+fmtPhone(myPrefs.phone):'')+(myPrefs.radius_mi&&myPrefs.zip?`, within ${myPrefs.radius_mi} miles of ${myPrefs.zip}`:''):'Alerts are paused'):'';nearInit();renderQuickAlerts()}
async function openPrefs(){if(!me){openAuth();return}
  const p=myPrefs||{},{data}=await sb.auth.getUser();
  $('pOrg').value=p.org||'';$('pEmail').value=p.email||data?.user?.email||'';$('pTown').value=p.town||'';$('pZip').value=p.zip||BPF[me]?.zip||'';$('pRadius').value=p.radius_mi||'';$('pContact').value=p.contact||'';
  $('pGift').value=p.usual_gift||'';$('pValue').value=p.usual_value??'';$('pWebsite').value=(p.website||'').replace(/^https:\/\//,'');$('pTagline').value=p.tagline||'';
  $('pOn').checked=p.alerts!==false;$('pListed').checked=p.listed!==false;$('pPhone').value=p.phone?fmtPhone(p.phone):'';$('pSms').checked=!!p.sms;[...$('pCats').querySelectorAll('input')].forEach(i=>i.checked=(p.cats||['goods','food','sponsor']).includes(i.value));
  $('pMsg').textContent='';$('prefsForm').hidden=false;$('pOrg').focus()}
$('pCancel').onclick=()=>{$('prefsForm').hidden=true};
$('prefsForm').addEventListener('submit',async e=>{e.preventDefault();
  const v=id=>$(id).value.trim();
  if(!v('pOrg')||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('pEmail'))){$('pMsg').textContent='Add your business name and a valid email.';return}
  if(v('pWebsite')&&!safeUrl(v('pWebsite'))){$('pMsg').textContent='Check the website address.';return}
  const phone=normPhone(v('pPhone'));
  if(v('pPhone')&&!phone){$('pMsg').textContent='Check the mobile number (10 digits for US numbers).';return}
  if($('pSms').checked&&!phone){$('pMsg').textContent='Add a mobile number for text alerts.';return}
  if(v('pZip')&&!/^\d{5}$/.test(v('pZip'))){$('pMsg').textContent='Check the ZIP code (5 digits).';return}
  if($('pRadius').value&&!v('pZip')){$('pMsg').textContent='Add your ZIP code so we know where to measure from.';return}
  const row={...(phone?{phone,sms:$('pSms').checked}:{}),owner:me,org:v('pOrg'),email:v('pEmail'),town:v('pTown'),zip:v('pZip')||null,radius_mi:$('pRadius').value?+$('pRadius').value:null,contact:v('pContact')||null,usual_gift:v('pGift')||null,usual_value:v('pValue')===''?null:Math.max(0,+v('pValue')),
    website:safeUrl(v('pWebsite'))||null,tagline:v('pTagline')||null,alerts:$('pOn').checked,listed:$('pListed').checked,cats:[...$('pCats').querySelectorAll('input:checked')].map(i=>i.value),updated_at:new Date().toISOString()};
  try{await q(sb.from('business_prefs').upsert(row,{onConflict:'owner'}));await loadPrefs();$('prefsForm').hidden=true}
  catch(err){const m=err.message||'';$('pMsg').textContent=/relation .*business_prefs.* does not exist|Could not find the table/i.test(m)?'Alerts are not switched on for this site yet.':/'(zip|radius_mi)' column/.test(m)?'Distance alerts aren’t switched on yet. Clear the ZIP and distance and save again.':/'(phone|sms)' column/.test(m)?'Text alerts aren’t switched on yet. Clear the mobile number and save again.':'Could not save: '+m}
});
function prefill(){
  if(!openPledge||!me)return;const f=document.querySelector(`[data-pform="${openPledge}"]`);if(!f||f.dataset.filled)return;
  const l=LIST.find(x=>x.id===openPledge);if(!l||l.kind==='offer')return;
  // Who you are: your alert settings, else your company profile, else your last pledge, else your sign-in email.
  const p=myPrefs||{},bp=BPF[me]||{},last=PL.filter(x=>x.uid===me).sort((a,b)=>b.createdAt-a.createdAt)[0]||{};
  const set=(n,val)=>{if(f.elements[n]&&val!=null&&val!==''&&!f.elements[n].value)f.elements[n].value=val};
  const org=p.org||bp.name||last.org||myName;
  set('org',org);set('contact',p.contact||bp.phone||last.contact||p.email||myEmail);set('tagline',p.tagline||last.tagline);set('website',(p.website||bp.website||'').replace(/^https:\/\//,''));
  set('amount',p.usual_value);set('message',p.usual_gift);
  if(f.elements.wish&&p.cats){const it=l.items.find(i=>p.cats.includes(i.cat));if(it)f.elements.wish.value=it.id}
  f.dataset.filled='1';if(!org)return;
  // We know who you are: hide the name and contact boxes behind a one-line summary.
  const who=[f.elements.org,f.elements.contact].map(i=>i&&i.closest('label')).filter(Boolean);
  if(f.elements.org.value&&f.elements.contact?.value){who.forEach(lb=>lb.hidden=true);
    f.insertAdjacentHTML('afterbegin',`<div class="filled">Pledging as <b>${esc(f.elements.org.value)}</b> · ${esc(f.elements.contact.value)} <button type="button" class="linkbtn" data-showwho>Change</button>${myPrefs&&myPrefs.usual_gift?'<br>Filled in with your usual gift. Check it, then tap Send pledge.':''}</div>`)}
  else f.insertAdjacentHTML('afterbegin',`<div class="filled">Filled in as ${esc(org)}. Check it, then tap Send pledge.</div>`);
}
function tryDeep(){if(!deep)return;const l=LIST.find(x=>x.id===deep);if(!l)return;
  if(!me){status('Sign in to pledge to '+l.title+'.');openAuth();return}
  deep=null;history.replaceState(null,'',location.pathname+location.search);
  if(l.uid!==me&&l.status!=='done'){openPledge=l.id;openTier=null;render();prefill()}
  setTimeout(()=>(document.querySelector(`[data-pform="${l.id}"]`)||document.querySelector(`[data-pledge="${l.id}"]`))?.scrollIntoView({block:'center'}),60)}
const readHash=()=>{const m=location.hash.match(/^#pledge-([0-9a-f-]{36})$/i);if(m)deep=m[1].toLowerCase()};
readHash();window.addEventListener('hashchange',()=>{readHash();tryDeep()});
document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.prefs){openPrefs();return}
  if(t.dataset.pledge&&me)setTimeout(prefill,0)});
document.addEventListener('click',e=>{const b=e.target.closest('[data-showwho]');if(!b)return;const f=b.closest('form');['org','contact'].forEach(n=>{const lb=f.elements[n]?.closest('label');if(lb)lb.hidden=false});b.remove();f.elements.org.focus()});
{const _rp=render;render=function(){_rp();if(openPledge&&me)prefill()}}

// ── Roles ───────────────────────────────────────────────────────────────────
async function loadRole(){
  myRole=null;if(!me){$('roleForm').hidden=true;renderAuth();return}
  try{let r;try{r=(await q(sb.from('profiles').select('role,name').eq('id',me)))[0]}catch{r=(await q(sb.from('profiles').select('role').eq('id',me)))[0]}myRole=r?.role||null;myName=r?.name||''}catch{myRole='?'}
  if(myRole==='?'){myRole=null;renderAuth();return}   // roles not set up in the database yet
  $('roleForm').hidden=!!myRole;renderAuth();
}
$('roleForm').addEventListener('submit',async e=>{e.preventDefault();
  const role=document.querySelector('input[name=rRole]:checked')?.value;if(!role){$('rErr').textContent='Choose one.';return}
  try{await q(sb.from('profiles').upsert({id:me,role,updated_at:new Date().toISOString()},{onConflict:'id'}));myRole=role;$('roleForm').hidden=true;renderAuth();render();roleTip()}
  catch(err){$('rErr').textContent='Could not save: '+friendly(err.message||'')}
});
function roleTip(){
  if(myRole==='business'&&myPrefs)return;if(myRole==='organizer'&&LIST.some(l=>MANAGE.has(l.uid)))return;if(myRole==='family'&&(rows.memberships||[]).some(m=>m.member===me))return;
  if(myRole==='business')status('Welcome! Turn on alerts on your page to hear about fundraisers that need what you give.');
  else if(myRole==='organizer')status('Welcome! Tap "Post a fundraiser" to share your first event and wish list.');
  else if(myRole==='family')status('Welcome! Open your organization’s fundraiser and tap "I’m a family member: ask to join" to volunteer.');
}

// ── Role views ──────────────────────────────────────────────────────────────
let INV=[],EI=[],FI=[],MGM={},openGift=null,giftWhere='dash',DIR=null,openInvite=null,claimedOnce=false,THX={},openThanks=null,SUMOFF=null;
const canPledge=()=>!me||myRole==='business';
const viewRole=()=>me&&myRole?myRole:'guest';
function applyRole(){const r=viewRole();document.body.dataset.role=r;
  document.querySelectorAll('[data-for]').forEach(el=>el.hidden=!el.dataset.for.split(' ').includes(r));
  $('findTitle').textContent=r==='organizer'?'Find a cause or post your own':r==='guest'?'Find a cause or post your own':'Find a cause';}
const fmtDate=d=>d?new Date(d+'T12:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}):'';
const KIND={event:'Fundraiser',season:'Season sponsorship',need:'Need',offer:'Offer'};
const etLabel=k=>k==='other-event'?'Other event':(TPL[k]&&TPL[k].label)||KIND[k]||k;
const etKey=l=>l.kind==='event'?(l.etype&&TPL[l.etype]?l.etype:'other-event'):l.kind;
const etOpts=(list,sel)=>{const m=new Map();for(const l of list){const k=etKey(l);if(KIND[k]!==undefined&&k==='offer')continue;m.set(k,(m.get(k)||0)+1)}
  return `<option value="">All kinds (${list.length})</option>`+[...m].sort((a,b)=>etLabel(a[0]).localeCompare(etLabel(b[0]))).map(([k,n])=>`<option value="${esc(k)}"${sel===k?' selected':''}>${esc(etLabel(k))} (${n})</option>`).join('')};
// ── Dashboard page (#dash): an organizer's own page for running their organizations ──
let goDash=false;const PLT=new Set();
function dashPage(){const ok=!!me&&myRole==='organizer',on=ok&&location.hash==='#dash',was=document.body.classList.contains('dashpage');
  document.body.classList.toggle('dashpage',on);
  let nl=document.getElementById('navDash');if(ok&&!nl){$('navLinks').insertAdjacentHTML('afterbegin','<a href="#dash" id="navDash" class="navdash">Dashboard</a>');nl=document.getElementById('navDash')}
  if(nl){nl.hidden=!ok;nl.classList.toggle('on',on)}
  if(on&&!was)scrollTo(0,0)}
window.addEventListener('hashchange',dashPage);
const plOpen=(id,todo)=>todo>0?!PLT.has(id):PLT.has(id);
document.addEventListener('click',e=>{const t=e.target.closest('[data-plt]');if(!t)return;const id=t.dataset.plt;PLT.has(id)?PLT.delete(id):PLT.add(id);renderDash()});
let DKIND='';
function checklistHtml(mine,fm,FIa){let off=false;try{off=localStorage.getItem('hm_chk_off')==='1'}catch{}if(off)return '';
  const p=ORGP[ACT||me],ids=new Set(mine.map(l=>l.id));
  const st=[[!!p,'Create your organization page','Your own link to share, with your logo and story.','data-editorg="1"','Create page'],
    [!!(p&&p.logo_url),'Add your logo','Businesses trust a page that looks like a real organization.','data-editorg="1"','Add logo'],
    [mine.length>0,'Post your first fundraiser','List what you need and the volunteer jobs.','data-open="event"','Post it'],
    [INV.some(i=>ids.has(i.listing_id))||PL.some(x=>ids.has(x.listingId))||orgPendNow().some(r=>/business|gift/.test(r.kind)),'Invite local businesses','Email the businesses you know. They give in a few taps.',(mine[0]?'data-goinvite="'+esc(mine[0].id)+'"':'data-open="event"'),'Invite'],
    [fm.length>0||FIa.length>0,'Invite your families','Families sign up for volunteer jobs.','data-sendfam-go="1"','Invite families']];
  const done=st.filter(x=>x[0]).length;if(done===st.length)return '';
  const next=st.findIndex(x=>!x[0]);
  return `<div class="drow chk"><div class="dtop"><div><h3>Get set up: ${done} of ${st.length} done</h3><div class="dmeta">A few quick steps and your fundraiser is ready to share.</div></div><button type="button" class="ghost small" data-chkoff="1" aria-label="Hide the setup checklist">Hide</button></div>
    <div class="chkbar" role="progressbar" aria-valuemin="0" aria-valuemax="${st.length}" aria-valuenow="${done}"><i style="width:${Math.round(done/st.length*100)}%"></i></div>
    <ol class="chklist">${st.map((x,i)=>`<li class="${x[0]?'ok':i===next?'next':''}"><span class="cb" aria-hidden="true">${x[0]?'✓':i+1}</span><span><b>${esc(x[1])}</b><small>${esc(x[2])}</small></span>${x[0]?'':`<button type="button" class="btn ${i===next?'primary':'outline'} small" ${x[3]}>${esc(x[4])}</button>`}</li>`).join('')}</ol></div>`}
document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.chkoff){try{localStorage.setItem('hm_chk_off','1')}catch{}renderDash();return}
  if('sendfamGo' in t.dataset){const el=document.getElementById('famInvite');if(el){el.scrollIntoView({behavior:'smooth',block:'center'});el.querySelector('input')?.focus()}}});
document.addEventListener('change',e=>{if(e.target.matches&&e.target.matches('[data-dkind]')){DKIND=e.target.value;renderDash()}});
function renderDash(){dashPage();
  if(viewRole()!=='organizer'){$('dashList').innerHTML='';return}
  const FIa=FI.filter(f=>f.org_owner===(ACT||me)),fm=rows.memberships.filter(m=>m.org_owner===(ACT||me)),fp=fm.filter(m=>m.status==='pending'),fa=fm.filter(m=>m.status==='approved'),fd=fm.filter(m=>m.status==='declined');
  const famHtml=`<div class="drow" id="families"><div class="dtop"><div><h3>Families</h3><div class="dmeta">Approve the families who belong to your organization so they can sign up for volunteer jobs.</div></div>${fp.length?`<span class="dstat" style="background:#fff1d6;color:#8a4b00">${fp.length} waiting</span>`:''}</div>
    ${VSET===null?'':`<label class="switch" style="margin:6px 0 10px"><input type="checkbox" data-volauto="${esc(ACT||me)}"${VSET[ACT||me]?' checked':''}><span class="knob" aria-hidden="true"></span><span><b>Automatically approve volunteers</b><span class="note">${VSET[ACT||me]?'On: approved families are on the schedule as soon as they sign up for a job.':'Off: you or a co-organizer approve or decline each volunteer sign-up.'}</span></span></label>`}
    ${fp.map(m=>`<div class="req"><b>${esc(m.family)}</b>${m.phone?`<span class="note">${esc(m.phone)}</span>`:''}<span class="tag amb">Asking to join</span><button type="button" class="bn small" data-approve="${esc(m.member)}">Approve</button><button type="button" class="ghost small" data-decline="${esc(m.member)}">Decline</button></div>`).join('')}
    ${fa.length?`<div class="note2"><b>Approved (${fa.length}):</b></div>${fa.map(m=>`<div class="req"><b>${esc(m.family)}</b>${m.phone?`<span class="note">${esc(m.phone)}</span>`:''}<button type="button" class="ghost small" data-decline="${esc(m.member)}">Remove</button></div>`).join('')}`:''}
    ${fd.length?`<details><summary class="note2">Declined (${fd.length})</summary>${fd.map(m=>`<div class="req"><b>${esc(m.family)}</b><button type="button" class="ghost small" data-approve="${esc(m.member)}">Approve instead</button></div>`).join('')}</details>`:''}
    ${!fm.length&&!FIa.length?'<div class="note2">No families yet. Invite them by email below, or share your fundraiser link and ask them to tap “I’m a family member: ask to join”.</div>':''}
    <div class="invmail" id="famInvite"><b>Invite a family by email</b><span class="note2">Invited families are approved automatically when they join with that email.</span>
      ${FIa.length?`<div class="note2">${FIa.map(f=>`${esc(f.family_name)} (${esc(f.email)}) · ${f.claimed_by?'joined ✓':'invited, not joined yet'}`).join('<br>')}</div>`:''}
      <div class="grid2"><label>Family name<input data-finame maxlength="60" placeholder="e.g. The Garcia family"></label><label>Their email<input data-fiemail type="email" maxlength="120" placeholder="parent@example.com"></label>
      <label class="full">Personal note (optional)<input data-finote maxlength="300" placeholder="e.g. We'd love your help at Basket Bingo!"></label></div>
      <div class="row" style="margin:0"><button type="button" class="btn outline" data-sendfam="1">Email invitation</button><span class="err" data-fierr></span></div></div></div>`;
  const mine=LIST.filter(l=>l.uid===(ACT||me)&&l.kind!=='offer').sort((a,b)=>(a.status==='done')-(b.status==='done')||String(a.eventDate||a.date||'9').localeCompare(String(b.eventDate||b.date||'9')));
  if(!mine.length){$('dashList').innerHTML='<div class="dempty"><b>You haven’t posted anything yet.</b><span>Post your first fundraiser with a wish list and volunteer jobs.</span><button class="btn primary" data-open="event">Post a fundraiser</button></div>'.replace('<div class="dempty">',approvalNote()+checklistHtml(mine,fm,FIa)+'<div class="dempty">')+famHtml+teamHtml();return}
  const fams=(orgs[me]?.members||[]).length,keys=new Set(mine.map(etKey));if(DKIND&&!keys.has(DKIND))DKIND='';
  const kindSel=keys.size>1?`<label class="kindfilter"><span>Show</span><select data-dkind aria-label="Kind of event">${etOpts(mine,DKIND)}</select></label>`:'';
  $('dashList').innerHTML=approvalNote()+checklistHtml(mine,fm,FIa)+kindSel+groupByOrg(DKIND?mine.filter(l=>etKey(l)===DKIND):mine,l=>{const all=PL.filter(p=>p.listingId===l.id),ps=all.filter(p=>p.state!=='declined'),todo=all.filter(p=>p.state==='pending').length,inv=INV.filter(i=>i.listing_id===l.id);
    const total=ps.reduce((s,p)=>s+(+p.amount||0),0),jobs=(l.shifts||[]).reduce((s,j)=>s+(shiftN(l.id,j.id)),0),spots=(l.shifts||[]).reduce((s,j)=>s+(+j.spots||0),0);
    return `<div class="drow"><div class="dtop"><div><h3 class="dtitle">${l.image_url?`<img class="dthumb" src="${esc(l.image_url)}" alt="" loading="lazy">`:''}${esc(l.title)}</h3><div class="dmeta">${countdown(l,true)}${esc(l.kind==='event'&&l.etype&&TPL[l.etype]?etLabel(l.etype):KIND[l.kind]||'')}${l.eventDate?' · '+esc(fmtDate(l.eventDate)):''} · ${esc(l.town)}${l.status==='done'?' · finished':''}</div></div>
      <div class="dstats">${todo?`<span class="dstat" style="background:#fff1d6;color:#8a4b00">${todo} to review</span>`:''}${(()=>{const n=rows.signups.filter(x=>x.listing_id===l.id&&x.status==='pending').length;return n?`<a class="dstat" style="background:#fff1d6;color:#8a4b00;text-decoration:none" href="#l-${esc(l.id)}" data-gojobs="${esc(l.id)}">${n} volunteer${n===1?'':'s'} to approve</a>`:''})()}<span class="dstat">${ps.length} pledge${ps.length===1?'':'s'}</span><span class="dstat">${l.confirmed.length} received</span>${spots?`<span class="dstat">${jobs} of ${spots} volunteer spots</span>`:''}<span class="dstat">${inv.length+EI.filter(e=>e.listing_id===l.id&&!e.claimed_by).length} invited</span></div></div>
      <div class="dacts">${all.length?`<button type="button" class="btn ${plOpen(l.id,todo)?'primary':'outline'}" data-plt="${esc(l.id)}" data-todo="${todo}">${plOpen(l.id,todo)?'Hide pledges':`Pledges (${all.length})`}${todo?` <span class="dstat" style="background:#fff1d6;color:#8a4b00">${todo} to review</span>`:''}</button>`:''}<button type="button" class="btn primary" data-invite="${esc(l.id)}">${openInvite===l.id?'Close':'Invite businesses'}</button><button type="button" class="btn outline" data-giftopen="${esc(l.id)}">${openGift===l.id?'Close':'Add a gift given offline'}</button><button type="button" class="btn outline" data-edit="${esc(l.id)}">Edit</button>${l.kind==='event'?`<button type="button" class="btn outline" data-copyev="${esc(l.id)}">Copy</button>`:''}<button type="button" class="btn outline" data-qr="${esc(l.id)}">QR code</button><button type="button" class="btn outline" data-dayof="${esc(l.id)}">Print day-of sheet</button>${ps.length?`<button type="button" class="btn outline" data-thanks="${esc(l.id)}">${openThanks===l.id?'Close thank-yous':'Send thank-yous'}${(()=>{const n=ps.filter(p=>p.state==='received'&&!THX[p.id]).length;return n?` <span class="dstat" style="background:#fff1d6;color:#8a4b00">${n}</span>`:''})()}</button>`:''}<a class="btn outline" href="#l-${esc(l.id)}">View public page</a></div>
      ${plOpen(l.id,todo)?`<div class="dpl">${pledgeList(l,ps)}</div>`:''}${openInvite===l.id?invitePanel(l,inv):''}${openGift===l.id&&giftWhere==='dash'?giftPanel(l):''}${openThanks===l.id?thanksPanel(l,ps):''}</div>`})+famHtml+teamHtml();
}
function invitePanel(l,inv){
  const eis=EI.filter(e=>e.listing_id===l.id);
  const emailForm=`<div class="invmail"><b>Not on Hometown Match yet? Invite by email</b>
    ${eis.length?`<div class="note2">${eis.map(e=>`${esc(e.business_name)} (${esc(e.email)}) · ${e.claimed_by?'joined ✓':'invited, not joined yet'}`).join('<br>')}</div>`:''}
    <div class="grid2"><label>Business name<input data-einame maxlength="80" placeholder="e.g. Main Street Bakery"></label><label>Their email<input data-eiemail type="email" maxlength="120" placeholder="owner@business.com"></label>
    <label class="full">Personal note (optional)<input data-einote maxlength="300" placeholder="e.g. We would love to have you as a sponsor this year!"></label></div>
    <div class="row" style="margin:0"><button type="button" class="btn outline" data-sendemail="${esc(l.id)}">Email invitation</button><span class="err" data-eierr></span></div>
    <div class="note2" style="margin-top:10px">Visiting businesses in person? <a href="/for-businesses/flyer/?org=${encodeURIComponent(orgNameFor(l.uid))}" target="_blank">Print a flyer with your name on it</a> · <a href="/for-businesses/" target="_blank">Why businesses join</a></div></div>`;
  if(DIR===null)return '<div class="invpanel"><span class="note2">Loading local businesses…</span></div>';
  if(!DIR.length)return '<div class="invpanel"><span class="note2">No businesses have joined yet. Invite one by email below.</span>'+emailForm+'</div>';
  const invited=new Set(inv.map(i=>i.business)),pledged=new Set(PL.filter(p=>p.listingId===l.id).map(p=>p.uid));
  const norm=x=>String(x||'').trim().toLowerCase(),cats=l.cats||[];
  const score=b=>(norm(b.town)===norm(l.town)||!b.town?2:0)+((b.cats||[]).some(c=>cats.includes(c))?1:0);
  const list=[...DIR].sort((a,b)=>score(b)-score(a)||a.org.localeCompare(b.org));
  return `<div class="invpanel" data-invpanel="${esc(l.id)}"><b>Choose businesses that would be a good fit</b><div class="bizlist">${list.map(b=>{const done=invited.has(b.id);
    return `<label class="biz"><input type="checkbox" value="${esc(b.id)}"${done?' checked disabled':''}><span><b>${esc(b.org)}</b><a class="note2" href="#biz-${esc(b.id)}" style="color:#0a5cff;display:block">View profile</a><small>${esc(b.town||'Any town')}${(b.cats||[]).length?' · gives '+esc(b.cats.map(c=>CN[c]||c).join(', ')):''}</small>${done?`<small>${pledged.has(b.id)?' ✓ Pledged':inv.find(i=>i.business===b.id)?.declined_at?' Declined':' Invited'}</small>`:score(b)>=3?'<small> <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg> Good fit</small>':''}</span></label>`}).join('')}</div>
    <label>Personal note (optional)<input maxlength="300" data-invnote placeholder="e.g. Your baskets were a hit last year!"></label>
    <div class="row" style="margin:0"><button type="button" class="btn primary" data-sendinv="${esc(l.id)}">Send invites</button><span class="err" data-inverr></span></div>${emailForm}</div>`;
}
// Badges count only what the person hasn't looked at yet. Seeing the list (on screen for a moment) clears it.
function viewedGet(k){try{return JSON.parse(localStorage.getItem('hm-'+k+'-viewed-'+me)||'[]')}catch{return []}}
function viewedAdd(k,ids){if(!me||!ids.length)return;const cur=viewedGet(k);const nx=[...new Set(cur.concat(ids))].slice(-500);try{localStorage.setItem('hm-'+k+'-viewed-'+me,JSON.stringify(nx))}catch{}}
function markViewed(which){if(!me)return;
  if(which==='inv'&&viewRole()==='business'){viewedAdd('inv',openInvites().map(x=>x.i.id));invBadge()}
  if(which==='vol'&&viewRole()==='family'){viewedAdd('vol',openVol().evs.map(l=>l.id));volBadge()}}
{const seenT={};const io='IntersectionObserver' in window?new IntersectionObserver(es=>es.forEach(e=>{const k=e.target.id==='inviteList'?'inv':'vol';
  clearTimeout(seenT[k]);if(e.isIntersecting&&e.target.offsetHeight>0)seenT[k]=setTimeout(()=>markViewed(k),1200)}),{threshold:0.25}):null;
  const watch=()=>{['inviteList','volList'].forEach(id=>{const el=$(id);if(el&&io&&!el.dataset.watched){el.dataset.watched='1';io.observe(el)}})};
  watch();setTimeout(watch,1500)}
function openInvites(){if(!me)return [];return INV.filter(i=>i.business===me&&!i.declined_at).map(i=>({i,l:LIST.find(x=>x.id===i.listing_id)})).filter(x=>x.l&&x.l.status!=='done'&&(!x.l.eventDate||x.l.eventDate>=today)&&!PL.some(p=>p.listingId===x.l.id&&p.uid===me))}
let invNoticed=false;
function invBadge(){const biz=!!me&&viewRole()==='business',open=biz?openInvites():[],vw=viewedGet('inv'),n=open.filter(x=>!vw.includes(x.i.id)).length,b=n?` <span class="invn">${n}</span>`:'';
  document.querySelectorAll('a[href="#invites"][data-for="business"]').forEach(a=>a.innerHTML='Your invitations'+b);
  let nl=document.getElementById('navInv');if(biz&&!nl){$('navLinks').insertAdjacentHTML('afterbegin','<a href="#invites" id="navInv" class="navdash">Invitations</a>');nl=document.getElementById('navInv')}
  if(nl){nl.hidden=!biz;nl.innerHTML='Invitations'+b}
  if(!biz||invNoticed)return;invNoticed=true;let seen=[];try{seen=JSON.parse(localStorage.getItem('hm-inv-seen-'+me)||'[]')}catch{}
  const fresh=open.filter(x=>!seen.includes(x.i.id));try{localStorage.setItem('hm-inv-seen-'+me,JSON.stringify(INV.filter(i=>i.business===me).map(i=>i.id)))}catch{}
  if(fresh.length)setTimeout(()=>status(fresh.length===1?`${fresh[0].l.org} invited you to help with ${fresh[0].l.title}. See it under Your invitations.`:`You have ${fresh.length} new invitations to help. See them under Your invitations.`),400)}
function renderInvites(){invBadge();
  if(viewRole()!=='business'){$('inviteList').innerHTML='';return}
  const all=INV.filter(i=>i.business===me).map(i=>({i,l:LIST.find(x=>x.id===i.listing_id)})).filter(x=>x.l),mine=all.filter(x=>!x.i.declined_at),gone=all.filter(x=>x.i.declined_at);
  const trash=gone.length?`<details class="invtrash"${INVTRASH?' open':''}><summary><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg> Declined (${gone.length})</summary>${gone.map(({i,l})=>`<div class="drow"><div class="dtop"><div><h3 class="dtitle">${esc(l.title)}</h3><div class="dmeta">${esc(l.org)}${l.eventDate?' · '+esc(fmtDate(l.eventDate)):''} · declined ${esc(new Date(i.declined_at).toLocaleDateString())}</div></div><button type="button" class="btn outline small" data-invrestore="${esc(i.id)}">Bring back</button></div></div>`).join('')}</details>`:'';
  if(!mine.length){$('inviteList').innerHTML=`<div class="dempty"><b>No invitations yet.</b><span>${myPrefs?'Organizers can find you because you set up alerts. Invitations will appear here.':'Set up alerts so organizers can find your business and invite you.'}</span></div>`+trash;return}
  const hasPl=l=>PL.some(p=>p.listingId===l.id&&p.uid===me);
  $('inviteList').innerHTML=[...mine].sort((a,b)=>hasPl(a.l)-hasPl(b.l)).map(({i,l})=>{const mp=PL.find(p=>p.listingId===l.id&&p.uid===me),done=!!mp;
    return `<div class="drow"><div class="dtop"><div><h3 class="dtitle">${l.image_url?`<img class="dthumb" src="${esc(l.image_url)}" alt="" loading="lazy">`:''}${esc(l.title)}</h3><div class="dmeta">${countdown(l,true)}${esc(l.org)} invited you${l.eventDate?' · '+esc(fmtDate(l.eventDate)):''} · ${esc(l.town)}</div></div>${mp?`<span class="tag ${mp.state==='declined'?'x':'g'}">${{pending:'Pledged, waiting for answer',accepted:'Pledge accepted',received:'Gift received \u2713',declined:'Pledge declined'}[mp.state]}</span>`:''}</div>
      ${i.note?`<div class="note2">“${esc(i.note)}”</div>`:''}
      <div class="dacts">${done?'':`<button type="button" class="btn primary" data-pledge="${esc(l.id)}">Help with one tap</button>`}<a class="btn outline" href="#l-${esc(l.id)}">See details</a>${done?'':`<button type="button" class="btn outline" data-invdecline="${esc(i.id)}">Not this time</button>`}</div></div>`}).join('')+trash;
}
let INVTRASH=false;
document.addEventListener('toggle',e=>{if(e.target.classList&&e.target.classList.contains('invtrash'))INVTRASH=e.target.open},true);
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;
  const id=t.dataset.invdecline||t.dataset.invrestore;if(!id)return;const dec=!!t.dataset.invdecline;
  if(dec&&!confirm('Decline this invitation? It moves to Declined, and you can bring it back anytime.'))return;
  t.disabled=true;const {error}=await sb.rpc('decline_invitation',{p_id:id,p_decline:dec});
  if(error){t.disabled=false;status(/decline_invitation/.test(error.message||'')?'Run supabase/invitation_decline.sql in Supabase first.':'Could not update: '+friendly(error.message));return}
  const r=INV.find(x=>x.id===id);if(r)r.declined_at=dec?new Date().toISOString():null;if(!dec)INVTRASH=false;render();status(dec?'Declined. It’s in Declined at the bottom if you change your mind.':'Invitation brought back.')});
// Families: events from their organizations that still need them to pick a volunteer job.
function openVol(){if(!me)return {evs:[],appr:[]};const appr=rows.memberships.filter(m=>m.member===me&&m.status==='approved');const owners=appr.map(m=>m.org_owner),mine=signups[me]||[];
  return {appr,evs:LIST.filter(l=>owners.includes(l.uid)&&l.kind==='event'&&l.status!=='done'&&(l.eventDate||'')>=today&&(l.shifts||[]).length&&!mine.some(s=>s.eventId===l.id))}}
let volNoticed=false;
function volBadge(){const fam=!!me&&viewRole()==='family',o=fam?openVol():{evs:[],appr:[]},vw=viewedGet('vol'),n=o.evs.filter(l=>!vw.includes(l.id)).length,b=n?` <span class="invn">${n}</span>`:'';
  document.querySelectorAll('a[href="#volunteering"][data-for="family"]').forEach(a=>a.innerHTML='Your volunteering'+b);
  let nl=document.getElementById('navVol');if(fam&&!nl){$('navLinks').insertAdjacentHTML('afterbegin','<a href="#volunteering" id="navVol" class="navdash">Volunteering</a>');nl=document.getElementById('navVol')}
  if(nl){nl.hidden=!fam;nl.innerHTML='Volunteering'+b}
  if(!fam||volNoticed)return;volNoticed=true;let seen={};try{seen=JSON.parse(localStorage.getItem('hm-vol-seen-'+me)||'{}')}catch{}
  const newOrgs=o.appr.filter(m=>!(seen.o||[]).includes(m.org_owner)),newEvs=o.evs.filter(l=>!(seen.e||[]).includes(l.id));
  try{localStorage.setItem('hm-vol-seen-'+me,JSON.stringify({o:o.appr.map(m=>m.org_owner),e:o.evs.map(l=>l.id).concat(seen.e||[]).slice(0,300)}))}catch{}
  const first=!seen.o;let msg='';
  if(newOrgs.length&&!first){const m=newOrgs[0],org=LIST.find(x=>x.uid===m.org_owner)?.org||'Your organization';msg=`You’re in! ${org} approved your family. `}
  if(newEvs.length)msg+=newEvs.length===1?`${newEvs[0].org} needs volunteers for ${newEvs[0].title} on ${fmtDate(newEvs[0].eventDate)}. Pick a job under Your volunteering.`:`${newEvs.length} events need volunteers. Pick your jobs under Your volunteering.`;
  if(msg)setTimeout(()=>status(msg.trim()),400)}
function renderVol(){volBadge();
  if(viewRole()!=='family'){$('volList').innerHTML='';return}
  const mem=rows.memberships.filter(m=>m.member===me),appr=mem.filter(m=>m.status==='approved').map(m=>m.org_owner),pend=mem.filter(m=>m.status==='pending');
  const evs=LIST.filter(l=>appr.includes(l.uid)&&l.kind==='event'&&l.status!=='done'&&(l.eventDate||'')>=today).sort((a,b)=>a.eventDate.localeCompare(b.eventDate));
  const mySign=signups[me]||[];
  let h=evs.map(l=>{const jobs=(l.shifts||[]),mine=mySign.filter(s=>s.eventId===l.id).map(s=>{const j=jobs.find(j=>j.id===s.shiftId);return j&&{...j,st:s.status}}).filter(Boolean);
    return `<div class="drow"><div class="dtop"><div><h3 class="dtitle">${l.image_url?`<img class="dthumb" src="${esc(l.image_url)}" alt="" loading="lazy">`:''}${esc(l.title)}</h3><div class="dmeta">${esc(l.org)} · ${esc(fmtDate(l.eventDate))}${l.time?' · '+esc(l.time):''}</div></div>${mine.length?(mine.some(j=>j.st==='pending')?'<span class="tag amb">Waiting for approval</span>':mine.some(j=>j.st==='approved')?'<span class="tag g">Approved ✓</span>':'<span class="tag x">Not needed this time</span>'):''}</div>
      <div class="note2">${mine.length?'Your job'+(mine.length>1?'s':'')+': '+mine.map(j=>esc(j.job)+(j.time?' ('+esc(j.time)+')':'')+(j.st==='pending'?' · waiting for the organizer to approve':j.st==='declined'?' · they have this one covered, so pick another job':' · approved')).join(', '):jobs.length?'You haven’t picked a job yet.':'No volunteer jobs posted yet.'}</div>
      <div class="dacts"><a class="btn ${mine.length?'outline':'primary'}" href="#l-${esc(l.id)}">${mine.length?'See event':'Choose a job'}</a>${mine.some(j=>j.st!=='declined')?`<button class="btn outline" data-cal="${esc(l.id)}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg> Add to calendar</button><a class="btn outline" target="_blank" rel="noopener" href="${esc(calGoogle(l,mine))}">Google Calendar</a>`:''}</div></div>`}).join('');
  h+=pend.map(m=>{const l=LIST.find(x=>x.uid===m.org_owner);return `<div class="drow"><div class="dmeta">Waiting for ${esc(l?l.org:'the organizer')} to approve ${esc(m.family)}.</div></div>`}).join('');
  if(!h)h=appr.length?'<div class="dempty"><b>No upcoming events yet.</b><span>When your organization posts an event, it will appear here.</span></div>':'<div class="dempty"><b>You haven’t joined an organization yet.</b><span>Find your school or team’s fundraiser below and tap “I’m a family member: ask to join”.</span><a class="btn primary" href="#fundraisers">Find your organization</a></div>';
  $('volList').innerHTML=h;
}
function renderRole(){applyRole();renderDash();renderInvites();renderVol()}
{const _r=render;render=function(){_r();renderRole();resumeIntent()}}
function resumeIntent(){let it=null;try{it=JSON.parse(localStorage.getItem('hm_intent')||'null')}catch{}
  if(!it||!me)return;if(Date.now()-it.t>36e5){try{localStorage.removeItem('hm_intent')}catch{}return}
  if(myRole!=='business'||!LIST.some(l=>l.id===it.id))return;
  try{localStorage.removeItem('hm_intent')}catch{}
  openPledge=it.id;openTier=it.tier||null;render();status('Welcome! Your pledge form is ready below.');
  setTimeout(()=>{const el=document.getElementById('l-'+it.id);if(el){el.scrollIntoView({block:'start'});el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),2400)}},120)}
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.goinvite){const l=LIST.find(x=>x.id===t.dataset.goinvite);if(!l)return;openInvite=l.id;if(location.hash!=='#dash'){if(!$('orgView').hidden)closeOrg();location.hash='#dash';dashPage()}
    if(isColl('sec:dash'))setColl('sec:dash',false);const ck='org:'+orgKey(l);if(isColl(ck))setColl(ck,false);
    renderDash();const go=()=>(document.querySelector(`[data-invpanel="${CSS.escape(l.id)}"]`)||document.querySelector(`[data-invite="${CSS.escape(l.id)}"]`)?.closest('.drow'))?.scrollIntoView({block:'start',behavior:'smooth'});go();
    DIR=null;try{DIR=await q(sb.rpc('business_directory'))}catch{DIR=[]}renderDash();go();return}
  if(t.dataset.invite){openInvite=openInvite===t.dataset.invite?null:t.dataset.invite;renderDash();
    if(openInvite){DIR=null;renderDash();try{DIR=await q(sb.rpc('business_directory'))}catch{DIR=[]}renderDash()}return}
  if(t.dataset.sendfam){const p=$('famInvite'),er=p.querySelector('[data-fierr]');
    const name=p.querySelector('[data-finame]').value.trim(),email=p.querySelector('[data-fiemail]').value.trim(),note=p.querySelector('[data-finote]').value.trim()||null;
    if(!name||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){er.textContent='Add the family name and a valid email.';return}
    t.disabled=true;er.textContent='Sending\u2026';
    try{await q(sb.from('family_invites').insert({org_owner:ACT||me,family_name:name,email,note}));await loadAll();status('Invitation emailed to '+name+'.')}
    catch(err){er.textContent=/duplicate|unique/i.test(err.message||'')?'You already invited that email.':/row-level/i.test(err.message||'')?'You can send up to 30 family invitations a day.':'Could not send: '+friendly(err.message||'');t.disabled=false}
    return}
  if(t.dataset.sendemail){const p=t.closest('.invpanel'),er=p.querySelector('[data-eierr]');
    const name=p.querySelector('[data-einame]').value.trim(),email=p.querySelector('[data-eiemail]').value.trim(),note=p.querySelector('[data-einote]').value.trim()||null;
    if(!name||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){er.textContent='Add the business name and a valid email.';return}
    t.disabled=true;er.textContent='Sending\u2026';
    try{await q(sb.from('email_invites').insert({listing_id:t.dataset.sendemail,business_name:name,email,note}));await loadAll();status('Invitation emailed to '+name+'.')}
    catch(err){er.textContent=/duplicate|unique/i.test(err.message||'')?'You already invited that email to this fundraiser.':/row-level/i.test(err.message||'')?'You can send up to 20 email invitations a day.':'Could not send: '+friendly(err.message||'');t.disabled=false}
    return}
  if(t.dataset.sendinv){const p=t.closest('[data-invpanel]'),ids=[...p.querySelectorAll('input[type=checkbox]:checked:not(:disabled)')].map(i=>i.value);
    if(!ids.length){p.querySelector('[data-inverr]').textContent='Tick at least one business.';return}
    const note=p.querySelector('[data-invnote]').value.trim()||null;t.disabled=true;
    try{await q(sb.from('invitations').insert(ids.map(b=>({listing_id:t.dataset.sendinv,business:b,note}))));await loadAll();status(`Invitation${ids.length>1?'s':''} sent to ${ids.length} business${ids.length>1?'es':''}.`)}
    catch(err){p.querySelector('[data-inverr]').textContent='Could not send: '+friendly(err.message||'');t.disabled=false}}
});

// ── Trophies and free advertising ───────────────────────────────────────────
const TROPHIES=[
  {key:'hero',name:'Community Hero',min:10,color:'#0a5cff',perk:'First spot on the home page and the biggest ad on the wall'},
  {key:'champion',name:'Champion',min:6,color:'#d99a00',perk:'Featured on the home page and a large ad on the wall'},
  {key:'neighbor',name:'Good Neighbor',min:3,color:'#8a96a8',perk:'An ad with your tagline and website on the wall'},
  {key:'helper',name:'Helping Hand',min:1,color:'#b8733a',perk:'Your name on the thank-you wall'}];
const trophyFor=t=>TROPHIES.find(x=>t>=x.min)||TROPHIES[TROPHIES.length-1];
const giftsTxt=n=>n+' gift'+(n===1?'':'s');
const cup=(c,s=22)=>`<svg class="trophy" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v3h3a3 3 0 0 1-3 4.5A5 5 0 0 1 13 14v3h3v3H8v-3h3v-3a5 5 0 0 1-4-3.5A3 3 0 0 1 4 6h3z" fill="${c}"/><path d="M7 7.5H5.5A1.5 1.5 0 0 0 7 9.2zM17 7.5h1.5A1.5 1.5 0 0 1 17 9.2z" fill="#fff" opacity=".5"/></svg>`;
const gkey=p=>p.uid||'m:'+String(p.org||'').trim().toLowerCase();
function givers(){
  const conf=PL.filter(p=>LIST.find(l=>l.id===p.listingId)?.confirmed.includes(p.id));
  const by={};for(const p of conf){const g=by[gkey(p)]??={uid:p.uid,gifts:0,total:0,causes:new Set(),last:null,ad:null};
    g.gifts++;g.total+=(+p.amount||0);g.causes.add(p.listingId);if(!g.last||p.createdAt>g.last.createdAt)g.last=p;if(p.ad&&(!g.ad||p.createdAt>g.ad.createdAt))g.ad=p}
  return Object.values(by).map(g=>({...g,org:(g.ad||g.last).org,tagline:g.ad?.tagline||'',website:g.ad?safeUrl(g.ad.website):'',featured:!!g.ad,trophy:trophyFor(g.gifts),n:g.causes.size}))
    .sort((a,b)=>b.gifts-a.gifts||b.total-a.total);
}
function renderTrophies(){
  $('fOffers').textContent=givers().length;
  $('trophyLegend').innerHTML=TROPHIES.map(t=>`<div class="lg">${cup(t.color,28)}<div><b>${t.name}</b><small>${t.min>1?t.min+'+ gifts':'1 gift'}</small></div></div>`).join('');
  const G=givers(),shown=G.filter(g=>g.featured);
  $('wall').innerHTML=shown.length?shown.map(g=>{const t=g.trophy,bp=BPF[g.uid],nm=bp?.name||g.org;
    const inner=`<span class="wl">${bp?.logo_url?`<img src="${esc(bp.logo_url)}" alt="">`:esc(initials(nm))}</span><b>${esc(nm)}</b><span class="wi" style="color:${t.color}">${cup(t.color,16)}${t.name}</span>`;
    return g.uid?`<a class="wt t-${t.key}" href="#biz-${esc(g.uid)}" title="${esc(nm)}: ${giftsTxt(g.gifts)} to ${g.n} local cause${g.n===1?'':'s'}">${inner}</a>`:`<div class="wt t-${t.key}" title="${esc(nm)}: ${giftsTxt(g.gifts)}">${inner}</div>`}).join('')
    :'<div class="empty full">No businesses on the thank-you wall yet. When an organizer confirms a gift, the business appears here and starts earning trophies.</div>';
  const top=shown.filter(g=>g.trophy.key==='hero'||g.trophy.key==='champion').slice(0,6);
  $('featured').hidden=!top.length;
  $('featuredList').innerHTML=top.map(g=>{const bp=BPF[g.uid];const inner=`${bp?.logo_url?`<img class="adlogo" src="${esc(bp.logo_url)}" alt="">`:cup(g.trophy.color,34)}<span><b>${esc(bp?.name||g.org)}</b><small>${g.trophy.name} · ${giftsTxt(g.gifts)} given</small>${g.tagline?`<small>${esc(g.tagline)}</small>`:''}</span>`;
    return g.uid?`<a class="fcard" href="#biz-${esc(g.uid)}">${inner}</a>`:`<div class="fcard">${inner}</div>`}).join('');
  // business: your giving
  if(viewRole()==='business'){const me_g=G.find(g=>g.uid===me)||{gifts:0,n:0};const t=trophyFor(me_g.gifts),i=TROPHIES.indexOf(t),next=i>0?TROPHIES[i-1]:null;
    const pending=PL.filter(p=>p.uid===me&&!LIST.find(l=>l.id===p.listingId)?.confirmed.includes(p.id)).length;
    $('givingCard').innerHTML=`<div class="give">${cup(me_g.gifts?t.color:'#c9d0db',48)}<div style="flex:1;min-width:0"><h3>${me_g.gifts?'You are a '+t.name:'Earn your first trophy'}</h3>
      <div class="note2">${giftsTxt(me_g.gifts)} confirmed to ${me_g.n} cause${me_g.n===1?'':'s'}${pending?` · ${giftsTxt(pending)} waiting for organizers to confirm`:''}</div>
      ${next?`<div class="bar2"><div style="width:${Math.min(100,me_g.gifts/next.min*100)}%"></div></div><div class="note2">${next.min-me_g.gifts} more gift${next.min-me_g.gifts===1?'':'s'} to reach <b>${next.name}</b>: ${next.perk.toLowerCase()}.</div>`:'<div class="note2">Top trophy reached. Thank you for everything you give!</div>'}</div></div>`}
  else $('givingCard').innerHTML='';
}
{const _rr=renderRole;renderRole=function(){_rr();renderTrophies()}}

// ── Company profiles ────────────────────────────────────────────────────────
let BPF={},bpLogo=undefined;
const initials=n=>String(n||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
const logoBox=(bp,name)=>bp?.logo_url?`<img src="${esc(bp.logo_url)}" alt="">`:esc(initials(name));
const social=(v,site)=>{v=String(v||'').trim();if(!v)return '';if(/^@?[\w.]+$/.test(v))return 'https://'+site+'/'+v.replace(/^@/,'');return safeUrl(v)};
function renderProfileCard(){
  if(viewRole()!=='business'){$('profileCard').innerHTML='';return}
  const bp=BPF[me];
  $('profileCard').innerHTML=bp?`<div class="pcard"><div class="logoprev">${logoBox(bp,bp.name)}</div><div style="flex:1;min-width:0"><h3 style="margin:0">${esc(bp.name)}</h3><div class="note2">${esc(bp.about?bp.about.slice(0,120)+(bp.about.length>120?'…':''):'Add an “About us” so organizers know you.')}</div></div><div class="dacts"><button type="button" class="btn outline" data-editbp="1">Edit profile</button><a class="btn primary" href="#biz-${esc(me)}">View public profile</a></div></div>`
    :`<div class="dempty"><b>Create your company profile</b><span>Add your logo, story, hours and links. It’s free advertising that organizers and the whole town can see.</span><button class="btn primary" data-editbp="1">Create profile</button></div>`;
  $('profileCard').insertAdjacentHTML('beforeend',mailCard(me,'biz'));
}
function openBpForm(){const bp=BPF[me]||{};
  $('bpName').value=bp.name||myPrefs?.org||'';$('bpTown').value=bp.town||myPrefs?.town||'';$('bpZip').value=bp.zip||'';$('bpAbout').value=bp.about||'';$('bpAddress').value=bp.address||'';$('bpPhone').value=bp.phone||'';
  $('bpWebsite').value=(bp.website||myPrefs?.website||'').replace(/^https:\/\//,'');$('bpHours').value=bp.hours||'';$('bpPublic').checked=!!bp.page_public;$('bpLink').innerHTML=bp.page_public&&bp.slug?'Your page: <a href="/b/'+esc(bp.slug)+'/" target="_blank" rel="noopener">hometownmatch.org/b/'+esc(bp.slug)+'</a> (it appears after the next nightly update)':'';$('bpFacebook').value=(bp.facebook||'').replace(/^https:\/\//,'');$('bpInstagram').value=(bp.instagram||'').replace(/^https:\/\//,'');
  bpLogo=undefined;$('bpLogoPrev').innerHTML=logoBox(bp,bp.name||$('bpName').value);$('bpMsg').textContent='';$('bpForm').hidden=false;$('bpName').focus()}
$('bpCancel').onclick=()=>{$('bpForm').hidden=true};
$('bpLogoRemove').onclick=()=>{bpLogo=null;$('bpLogoPrev').textContent=initials($('bpName').value)};
$('bpLogo').onchange=async e=>{const f=e.target.files[0];if(!f)return;
  try{const img=await createImageBitmap(f),s=Math.min(1,400/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);bpLogo=await new Promise(r=>c.toBlob(r,'image/webp',.85))||await new Promise(r=>c.toBlob(r,'image/png'));
    $('bpLogoPrev').innerHTML=`<img src="${URL.createObjectURL(bpLogo)}" alt="">`;$('bpMsg').textContent=''}
  catch{$('bpMsg').textContent='That image could not be read. Try a PNG or JPG.'}
  e.target.value=''};
$('bpForm').addEventListener('submit',async e=>{e.preventDefault();const v=id=>$(id).value.trim();
  if(!v('bpName')){$('bpMsg').textContent='Add your business name.';return}
  const web=v('bpWebsite')?safeUrl(v('bpWebsite')):'',fb=social(v('bpFacebook'),'facebook.com'),ig=social(v('bpInstagram'),'instagram.com');
  if(v('bpWebsite')&&!web||v('bpFacebook')&&!fb||v('bpInstagram')&&!ig){$('bpMsg').textContent='Check the website and social links.';return}
  if(v('bpZip')&&!/^\d{5}$/.test(v('bpZip'))){$('bpMsg').textContent='Enter a 5-digit ZIP code.';return}
  $('bpMsg').textContent='Saving…';
  try{let logo=BPF[me]?.logo_url||null;
    if(bpLogo===null)logo=null;
    else if(bpLogo){const ext=bpLogo.type==='image/png'?'png':'webp',path=`${me}/logo-${Date.now()}.${ext}`;
      const up=await sb.storage.from('logos').upload(path,bpLogo,{contentType:bpLogo.type,upsert:true});if(up.error)throw up.error;
      logo=sb.storage.from('logos').getPublicUrl(path).data.publicUrl}
    await q(sb.from('business_profiles').upsert({owner:me,...(v('bpZip')||BPF[me]?.zip?{zip:v('bpZip')||null}:{}),name:v('bpName'),town:v('bpTown')||null,about:v('bpAbout')||null,address:v('bpAddress')||null,phone:v('bpPhone')||null,website:web||null,facebook:fb||null,instagram:ig||null,hours:v('bpHours')||null,page_public:$('bpPublic').checked,logo_url:logo,updated_at:new Date().toISOString()},{onConflict:'owner'}));
    $('bpForm').hidden=true;await loadAll();status('Your company profile is saved.')}
  catch(err){$('bpMsg').textContent=/'zip' column/.test(err.message||'')?'ZIP codes aren’t switched on yet (run zip_codes.sql). Clear the ZIP and save again.':/business_profiles|logos|bucket/i.test(err.message||'')?'Company profiles are not switched on for this site yet.':'Could not save: '+friendly(err.message||'')}
});
function showBiz(uid){
  const bp=BPF[uid],g=givers().find(x=>x.uid===uid),name=bp?.name||g?.org||PL.find(p=>p.uid===uid)?.org||'Local business';
  const causes=PL.filter(p=>p.uid===uid&&LIST.find(l=>l.id===p.listingId)?.confirmed.includes(p.id)).map(p=>({p,l:LIST.find(l=>l.id===p.listingId)}));
  const t=g?g.trophy:null,fact=(k,v)=>v?`<div><b>${k}</b>${v}</div>`:'';
  const tel=bp?.phone?`<a href="tel:${esc(bp.phone.replace(/[^\d+]/g,''))}">${esc(bp.phone)}</a>`:'';
  const addr=bp?.address?`<a href="https://maps.google.com/?q=${encodeURIComponent(bp.address+(bp.town?', '+bp.town:''))}" target="_blank" rel="noopener noreferrer">${esc(bp.address)}</a>`:'';
  const link=(u,label)=>u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(label||u.replace(/^https:\/\/(www\.)?/,'').replace(/\/$/,''))}</a>`:'';
  $('bizSheet').innerHTML=`<div class="bhero"><div class="blogo">${logoBox(bp,name)}</div><div style="min-width:0"><h2 id="bizTitle">${esc(name)}</h2><p>${esc(bp?.town||'')}${t?(bp?.town?' · ':'')+t.name:''}</p></div><button type="button" class="bclose" data-closebiz aria-label="Close">×</button></div>
    <div class="bbody">
      ${bp?.about?`<p style="margin:0;font-size:17px;white-space:pre-wrap">${esc(bp.about)}</p>`:''}
      ${t?`<div class="btrophy">${cup(t.color,36)}<div><b>${t.name}</b><div class="note2">Has given ${giftsTxt(g.gifts)} to ${g.n} local cause${g.n===1?'':'s'}</div></div></div>`:''}
      <div class="bfacts">${fact('Website',link(bp?.website))}${fact('Phone',tel)}${fact('Address',addr)}${fact('Hours',bp?.hours?esc(bp.hours):'')}${fact('Facebook',link(bp?.facebook,'Facebook page'))}${fact('Instagram',link(bp?.instagram,'Instagram'))}</div>
      <div><h3 style="margin:0 0 10px;font-size:18px">Causes supported</h3>${causes.length?`<ul class="blist">${causes.map(({p,l})=>`<li><b>${esc(l.title)}</b><small>${esc(l.org)}${l.eventDate?' · '+esc(fmtDate(l.eventDate)):''}${p.item?' · '+esc(p.item):''}</small></li>`).join('')}</ul>`:'<p class="note2" style="margin:0">No confirmed gifts yet.</p>'}</div>
      ${bp?.page_public&&bp.slug?`<p class="note2" style="margin:0"><a href="/b/${esc(bp.slug)}/">Shareable page: hometownmatch.org/b/${esc(bp.slug)}</a></p>`:''}
      ${uid===me?'<div class="dacts"><button type="button" class="btn outline" data-editbp="1">Edit profile</button></div>':''}
    </div>`;
  $('bizView').hidden=false;document.body.style.overflow='hidden';setTimeout(()=>$('bizSheet').querySelector('.bclose')?.focus(),30);
}
function closeBiz(){$('bizView').hidden=true;document.body.style.overflow='';if(/^#biz-/.test(location.hash))history.replaceState(null,'',location.pathname+location.search)}
function routeBiz(){const su=location.hash.match(/^#signup-(business|family|organizer)(?:&(.*))?$/);if(su){history.replaceState(null,'',location.pathname+location.search);if(!me){openAuth('up');const r=document.querySelector(`input[name=aRole][value=${su[1]}]`);if(r)r.checked=true;
    const pr=new URLSearchParams(su[2]||''),em=(pr.get('e')||'').trim(),nm=(pr.get('n')||'').trim();if(em&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em))$('aEmail').value=em.slice(0,120);if(nm)$('aName').value=nm.slice(0,80);
    if(em)setTimeout(()=>$('aPass').focus(),300)}else if(su[1]==='family')location.hash='#volunteering';return}const m=location.hash.match(/^#biz-([\w-]{1,64})$/);if(m)showBiz(m[1])}
window.addEventListener('hashchange',()=>{if(!/^#biz-/.test(location.hash)&&!$('bizView').hidden)closeBiz();routeBiz()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('bizView').hidden)closeBiz()});
$('bizView').addEventListener('click',e=>{if(e.target===$('bizView'))closeBiz()});
document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
  if('closebiz' in t.dataset){closeBiz();return}
  if(t.dataset.editbp){closeBiz();openBpForm();setTimeout(()=>$('bpForm').scrollIntoView({block:'start'}),50)}});
{const _rr2=renderRole;renderRole=function(){_rr2();renderProfileCard()}}

// ── Edit a posted fundraiser ────────────────────────────────────────────────
function editListing(l){
  openForm(l.kind);editingId=l.id;
  const set=(id,v)=>{$(id).value=v??''};
  $('formTitle').textContent=l.kind==='event'?'Edit fundraiser':l.kind==='season'?'Edit sponsor levels':'Edit need';
  $('formHint').textContent='Change anything and tap Save changes. Pledges and volunteer sign-ups are kept.';
  $('fTpl').closest('label').hidden=true;
  set('fOrg',l.org);set('fTown',l.town);set('fTitle',l.title);set('fAmt',+l.amount||'');set('fContact',l.contact);set('fDetails',l.details);set('fEtype',l.etype);
  if(l.kind==='event'){set('fEDate',l.eventDate);set('fTime',/^\d{1,2}:\d{2}$/.test(l.time||'')?l.time:'');set('fVenue',l.venue);set('fPerks',l.perks);
    $('fItems').innerHTML='';(l.items||[]).forEach(it=>{addItemRow(it.name,it.cat,it.qty);$('fItems').lastElementChild.dataset.id=it.id});if(!(l.items||[]).length)addItemRow();
    $('fShifts').innerHTML='';(l.shifts||[]).forEach(s=>{addShiftRow(s.job,s.time,s.spots);$('fShifts').lastElementChild.dataset.id=s.id})}
  else if(l.kind==='season'){set('fSeason',l.season);set('fDate',l.date);
    $('fTiers').innerHTML='';(l.tiers||[]).forEach(t=>{addTierRow(t.name,t.price,t.spots,t.benefits);$('fTiers').lastElementChild.dataset.id=t.id})}
  else{set('fCat',l.cat);set('fDate',l.date);set('fPerks',l.perks)}
  fImgCurrent=l.image_url||null;showFImg(fImgCurrent);fDocs=Array.isArray(l.docs)?[...l.docs]:[];fDocNew=[];fDocTouched=false;$('fDocMsg').textContent='';showDocs();
  $('fSubmit').textContent='Save changes';
  setTimeout(()=>{$('form').scrollIntoView({block:'start'});$('fTitle').focus()},50);
}
document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t||!t.dataset.edit)return;
  const l=LIST.find(x=>x.id===t.dataset.edit);if(l&&isMine(l))editListing(l)});

// ── Co-organizers (the chair adds them) ─────────────────────────────────────
let TEAM=[],ORGS=[],MANAGE=new Set(),ACT=null;
function setTeam(){const chairs=TEAM.filter(t=>t.member===me).map(t=>t.chair);MANAGE=new Set(me?[me,...ORGS.map(o=>o.id),...chairs]:[]);
  let saved=null;try{saved=localStorage.getItem('hm-act-'+me)}catch{}
  ACT=saved&&MANAGE.has(saved)&&(saved!==me||showOwn())?saved:(showOwn()?me:(ORGS[0]?.id||chairs[0]))}
// The login's own (unnamed) organization only shows when it's in use or there's nothing else.
const ownUsed=()=>LIST.some(l=>l.uid===me)||!!ORGP[me]||TEAM.some(t=>t.chair===me)||FI.some(f=>f.org_owner===me)||(rows.memberships||[]).some(m=>m.org_owner===me);
const showOwn=()=>ownUsed()||!(ORGS.length||TEAM.some(t=>t.member===me));
const amChair=o=>o===me||ORGS.some(x=>x.id===o);
function orgNameFor(o){return ORGP[o]?.name||ORGS.find(x=>x.id===o)?.name||LIST.filter(l=>l.uid===o).sort((a,b)=>b.createdAt-a.createdAt)[0]?.org||(o===me?'Your organization':'Organization')}
function orgChoices(){const out=[...(showOwn()?[me]:[]),...ORGS.map(o=>o.id),...TEAM.filter(t=>t.member===me).map(t=>t.chair)];return [...new Set(out)].map(id=>({id,name:orgNameFor(id),co:!amChair(id)}))}
function setAct(o){ACT=o;try{localStorage.setItem('hm-act-'+me,o)}catch{}openInvite=null;render();renderAuth()}
function orgSwitchHtml(){const ch=orgChoices();
  return `<div class="orgswitch"><label><span>Organization</span><select data-actsel aria-label="Switch organization">${ch.map(c=>`<option value="${esc(c.id)}"${c.id===ACT?' selected':''}>${esc(c.name)}${c.co?' (co-organizer)':''}</option>`).join('')}</select></label>
    ${APPROVAL===null||APPROVAL==='approved'?`<button type="button" class="btn outline" data-neworg>+ New organization</button>`:''}
    ${SUMOFF===null?'':`<label class="switch sumsw" title="A Monday email with new pledges, gifts to collect and what’s coming up"><input type="checkbox" data-sumsw${SUMOFF?'':' checked'}><span class="knob" aria-hidden="true"></span><span>Weekly summary email</span></label>`}
    <div class="neworg" hidden><label>Name of the new organization<input data-neworgname maxlength="80" placeholder="e.g. Warrington Fire Company"></label><button type="button" class="btn primary" data-neworggo>Create</button><button type="button" class="btn outline" data-neworgcancel>Cancel</button><span class="err" data-neworgerr></span></div></div>`}
document.addEventListener('change',e=>{if(e.target.matches&&e.target.matches('[data-actsel]'))setAct(e.target.value)});
document.addEventListener('change',async e=>{const c=e.target;if(!c.matches||!c.matches('[data-sumsw]'))return;const on=c.checked;c.disabled=true;
  const {error}=on?await sb.from('summary_optout').delete().eq('user_id',me):await sb.from('summary_optout').upsert({user_id:me});c.disabled=false;
  if(error){c.checked=!on;status(/summary_optout/.test(error.message||'')?'Run supabase/weekly_summary.sql in Supabase first.':'Couldn’t change it: '+friendly(error.message));return}
  SUMOFF=!on;status(on?'Weekly summary email is on. It comes Monday mornings when there’s news.':'Weekly summary email is off.')});
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.neworg!==undefined&&t.hasAttribute('data-neworg')){const w=t.closest('.orgswitch').querySelector('.neworg');w.hidden=false;w.querySelector('input').focus();return}
  if(t.hasAttribute('data-neworgcancel')){t.closest('.neworg').hidden=true;return}
  if(t.hasAttribute('data-neworggo')){const w=t.closest('.neworg'),name=w.querySelector('input').value.trim(),er=w.querySelector('[data-neworgerr]');
    if(!name){er.textContent='Type the organization’s name.';return}
    if(orgChoices().some(c=>c.name.toLowerCase()===name.toLowerCase())){er.textContent='You already have an organization with that name.';return}
    t.disabled=true;er.textContent='';
    const {data,error}=await sb.from('organizations').insert({name,created_by:me}).select().single();t.disabled=false;
    if(error){er.textContent=/organizations/.test(error.message||'')&&/exist|find/i.test(error.message||'')?'Run supabase/multi_org.sql in Supabase first.':/row-level/.test(error.message||'')?'Your organizer account needs to be approved first (or you have 10 organizations already).':'Couldn’t create it: '+friendly(error.message);return}
    ORGS.push(data);setTeam();setAct(data.id);status('Created '+name+'. Make its page or post its first fundraiser.');return}
});
const orgNameOf=uid=>(LIST.filter(l=>l.uid===uid).sort((a,b)=>b.createdAt-a.createdAt)[0]?.org)||'the organization';
function teamHtml(){
  const o=ACT||me,asCo=amChair(o)?[]:TEAM.filter(t=>t.member===me&&t.chair===o),mine=TEAM.filter(t=>t.chair===o);
  if(asCo.length)return `<div class="drow"><div class="dtop"><div><h3>Organizing team</h3><div class="dmeta">You’re a co-organizer for ${asCo.map(t=>esc(orgNameOf(t.chair))).join(', ')}. You can manage its fundraisers, pledges and families. Only the chair can change the team.</div></div></div>
    <div class="dacts">${asCo.map(t=>`<button type="button" class="btn outline" data-leaveco="${esc(t.id)}">Leave ${esc(orgNameOf(t.chair))}</button>`).join('')}</div></div>`;
  return `<div class="drow" id="team"><div class="dtop"><div><h3>Co-organizers</h3><div class="dmeta">As chair, you can add people to help run your fundraisers. Co-organizers can post and edit fundraisers, accept pledges, approve families and invite businesses, but can’t change the team.</div></div></div>
    ${mine.map(t=>`<div class="req"><b>${esc(t.name||t.email)}</b><span class="note">${esc(t.email)}</span><span class="tag ${t.member?'g':'amb'}">${t.member?'Joined':'Invited'}</span><button type="button" class="ghost small" data-rmco="${esc(t.id)}">Remove</button></div>`).join('')}
    <div class="invmail" id="coForm"><b>Add a co-organizer</b><div class="grid2"><label>Name<input data-coname maxlength="80" placeholder="e.g. Pat Smith"></label><label>Their email<input data-coemail type="email" maxlength="120" placeholder="pat@example.com"></label></div>
      <div class="row" style="margin:0"><button type="button" class="btn outline" data-addco="1">Add and email invitation</button><span class="err" data-coerr></span></div></div></div>`;
}
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.addco){const p=$('coForm'),er=p.querySelector('[data-coerr]'),name=p.querySelector('[data-coname]').value.trim(),email=p.querySelector('[data-coemail]').value.trim();
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){er.textContent='Add a valid email.';return}
    t.disabled=true;er.textContent='Sending…';
    try{await q(sb.from('co_organizers').insert({chair:ACT||me,email,name:name||null}));await loadAll();status('Co-organizer invitation emailed to '+(name||email)+'.')}
    catch(err){er.textContent=/duplicate|unique/i.test(err.message||'')?'That email is already on your team.':/row-level/i.test(err.message||'')?'Only the chair can add co-organizers.':'Could not add: '+friendly(err.message||'');t.disabled=false}return}
  if(t.dataset.rmco||t.dataset.leaveco){if(t.dataset.sure!=='1'){t.dataset.sure='1';t.textContent=t.dataset.rmco?'Tap again to remove':'Tap again to leave';return}
    act(()=>q(sb.from('co_organizers').delete().eq('id',t.dataset.rmco||t.dataset.leaveco)))}
});

// ── Organizer approval and admin ────────────────────────────────────────────
let APPROVAL=null,IS_ADMIN=false,ADM=[],REPORTS=[],OINV=[],PEND=[],ORGPEND=[],PEND_ERR='',USERS=[],USERS_ERR='',userQ='';
async function loadApproval(){APPROVAL=null;if(!me||myRole!=='organizer')return;try{const r=await q(sb.from('organizer_approvals').select('status').eq('user_id',me));APPROVAL=r[0]?.status||'pending'}catch{APPROVAL=null}
  // Connect any organizer invite sent to this email, even for accounts that are already approved.
  if(APPROVAL!=='declined'&&oiClaimTried!==me){oiClaimTried=me;try{if((await sb.rpc('claim_organizer_invite')).data===true){const was=APPROVAL;APPROVAL='approved';status(was==='pending'?'You\u2019re approved to post. Welcome to Hometown Match!':'Your invitation is connected. Its organization is now in your Organization menu.');setTimeout(loadAll,0)}}catch{}}}
let oiClaimTried=null;
const canPost=()=>APPROVAL===null||APPROVAL==='approved'||(ACT&&ACT!==me);
function approvalNote(){
  if(canPost())return '';
  return APPROVAL==='declined'?'<div class="banner" style="margin:0">Your organizer account wasn’t approved, so you can’t post fundraisers. If you think this is a mistake, write to hello@hometownmatch.org.</div>'
    :'<div class="banner" style="margin:0"><b>Your organizer account is waiting for approval.</b> We check every new organizer to keep Hometown Match safe for businesses and families. You’ll get an email as soon as you can post.</div>';
}

const PEND_KINDS=[['organizer','Organizers invited','haven’t created their account yet'],['co-organizer','Co-organizers invited','haven’t joined their team yet'],
  ['business','Businesses invited','haven’t joined yet'],['business on site','Businesses asked to support','haven’t pledged yet'],['gift invite','Businesses thanked for an offline gift','haven’t joined yet'],['family','Families invited','haven’t joined yet'],['family request','Families asking to join','waiting for the organizer to approve']];
const pendAgo=d=>{const n=Math.floor((Date.now()-new Date(d))/864e5);return n<1?'today':n===1?'1 day ago':n+' days ago'};
const REM_CAP=5;
function pendGroups(list,org){const px=org?'data-opend':'data-pend';
  const remOf=(kind,r)=>org?(r.reminders?{n:r.reminders,last_sent:r.last_sent}:null):REMS[kind+'|'+r.id];
  const rowHtml=(r,kind,tag)=>{const rm=remOf(kind,r);
    return `<div class="req"><b>${esc(r.name||r.email)}</b><span class="note">${tag?esc(tag)+' · ':''}${r.name&&r.email?esc(r.email)+' · ':''}${r.org?esc(r.org)+' · ':''}${(kind==='business'||kind==='gift invite')&&r.detail?'for '+esc(r.detail)+' · ':''}${kind==='family request'&&r.detail?esc(r.detail)+' · ':''}${r.invited_by?'by '+esc(r.invited_by)+' · ':''}${esc(pendAgo(r.created_at))}</span>${r.id&&kind!=='family request'?`<span class="note rem">${rm?'reminded '+rm.n+'× · last '+esc(pendAgo(rm.last_sent)):'no reminders yet'}</span><button type="button" class="ghost small" ${px}remind="${esc(kind)}|${esc(r.id)}">Remind</button>`:''}${r.id?`<button type="button" class="ghost small" ${px}rm="${esc(kind)}|${esc(r.id)}">Remove</button>`:''}</div>`};
  const used=r=>!org&&r.id&&r.kind!=='family request'&&(REMS[r.kind+'|'+r.id]?.n||0)>=REM_CAP;
  const stuck=list.filter(used);
  const bucket=stuck.length?`<details class="pendgrp" open><summary><b>Reminders used up</b> <span class="dstat">${stuck.length}</span> <span class="note">${REM_CAP} automatic reminders sent. Send one by hand or remove.</span></summary>${stuck.map(r=>rowHtml(r,r.kind,(PEND_KINDS.find(k=>k[0]===r.kind)||[])[1])).join('')}</details>`:'';
  return bucket+PEND_KINDS.map(([kind,title,sub])=>{const rows=list.filter(r=>r.kind===kind&&!used(r));if(!rows.length)return '';
    return `<details class="pendgrp"${rows.length<=5?' open':''}><summary><b>${esc(title)}</b> <span class="dstat">${rows.length}</span> <span class="note">${esc(sub)}</span></summary>
      ${rows.map(r=>rowHtml(r,kind)).join('')}</details>`}).join('')}
const orgPendNow=()=>ORGPEND.filter(r=>r.owner===(ACT||me));
function orgPendCard(){const OP=orgPendNow();if(!OP.length)return '';const k='org:pend';
  return `<div class="drow" style="margin-bottom:12px"><div class="dtop">${collBtn(k)}<div><h3>Pending invitations</h3><div class="dmeta">People you invited who haven’t joined or pledged yet. Send a reminder or remove them.</div></div><span class="dstat" style="background:#fff1d6;color:#8a4b00">${OP.length} pending</span></div>
    <div data-collbody="${k}"${isColl(k)?' hidden':''}>${pendGroups(OP,true)}</div></div>`}
function pendingCard(){const k='adm:pend',groups=pendGroups(PEND,false);
  return `<div class="drow"><div class="dtop">${collBtn(k)}<div><h3>Pending invitations</h3><div class="dmeta">Everyone invited who hasn’t joined yet, across all organizations, and families waiting for an organizer’s answer.</div></div>${PEND.length?`<span class="dstat" style="background:#fff1d6;color:#8a4b00">${PEND.length} pending</span>`:''}</div>
    <div data-collbody="${k}"${isColl(k)?' hidden':''}>${PEND_ERR?`<div class="note2" style="color:#b42318">Couldn’t load the pending list: ${esc(PEND_ERR)}. Run supabase/admin_invites.sql, then supabase/multi_org.sql, in Supabase.</div>`:''}${groups||(PEND_ERR?'':'<div class="note2">Nothing pending. ✓</div>')}</div></div>`}
// ── Admin page (#admin): only the admin tools, opened from the Admin button ──
function adminPage(){const on=IS_ADMIN&&location.hash==='#admin',was=document.body.classList.contains('adminpage');
  document.body.classList.toggle('adminpage',on);$('admin').hidden=!on;
  let nl=document.getElementById('navAdmin');if(IS_ADMIN&&!nl){$('navLinks').insertAdjacentHTML('afterbegin','<a href="#admin" id="navAdmin" class="navadmin">Admin</a>');nl=document.getElementById('navAdmin')}
  if(nl){nl.hidden=!IS_ADMIN;nl.classList.toggle('on',on)}
  if(on&&!was)scrollTo(0,0)}
window.addEventListener('hashchange',()=>{const was=document.body.classList.contains('adminpage')||document.body.classList.contains('dashpage');adminPage();dashPage();if(was&&!document.body.classList.contains('adminpage')&&!document.body.classList.contains('dashpage')){const el=location.hash&&document.querySelector(location.hash.replace(/[^#\w-]/g,''));if(el)setTimeout(()=>el.scrollIntoView(),0)}});
function adminStats(){const orgIds=new Set(LIST.filter(l=>l.kind!=='offer').map(l=>l.uid)),open=LIST.filter(l=>l.kind!=='offer'&&l.status!=='done');
  const biz=new Set(PL.map(p=>p.uid)),fam=new Set((rows.memberships||[]).filter(m=>m.status==='approved').map(m=>m.member)),ps=PL.filter(p=>p.state!=='declined');
  const tile=(n,t)=>`<div class="astat"><b>${n}</b><span>${t}</span></div>`;
  return `<div class="astats">${tile(ADM.filter(o=>o.status==='approved').length,'approved organizers')}${tile(orgIds.size,'organizations posting')}${tile(open.length,'open fundraisers')}${tile(biz.size,'businesses pledging')}${tile(ps.length,'pledges')}${tile(PL.filter(p=>p.state==='received').length,'gifts received')}</div>`}
let ADKIND='';
document.addEventListener('change',e=>{if(e.target.matches&&e.target.matches('[data-adkind]')){ADKIND=e.target.value;renderAdmin()}});
function fundCard(){const all=LIST.filter(l=>l.kind!=='offer').sort((a,b)=>(a.status==='done')-(b.status==='done')||String(b.eventDate||b.date||'').localeCompare(String(a.eventDate||a.date||'')));
  if(ADKIND&&!all.some(l=>etKey(l)===ADKIND))ADKIND='';const k='adm:fund',shown=ADKIND?all.filter(l=>etKey(l)===ADKIND):all;
  const row=l=>`<div class="req"><b><a class="plink" href="#l-${esc(l.id)}">${esc(l.title)}</a></b><span class="note">${esc(l.org)} · ${esc(l.kind==='event'?etLabel(etKey(l)):KIND[l.kind])}${l.eventDate?' · '+esc(fmtDate(l.eventDate)):''}${l.status==='done'?' · finished':''} · ${PL.filter(p=>p.listingId===l.id&&p.state!=='declined').length} pledges</span><button type="button" class="ghost small" data-admdel="${esc(l.id)}">Remove post</button></div>`;
  return `<div class="drow"><div class="dtop">${collBtn(k)}<div><h3>Fundraisers</h3><div class="dmeta">Everything organizations have posted. Filter by kind of event.</div></div><span class="dstat">${all.length}</span></div>
    <div data-collbody="${k}"${isColl(k)?' hidden':''}><label class="kindfilter"><span>Show</span><select data-adkind aria-label="Kind of event">${etOpts(all,ADKIND)}</select></label>${shown.map(row).join('')||'<div class="note2">Nothing posted yet.</div>'}</div></div>`}
function renderAdmin(){
  adminPage();if(!IS_ADMIN){$('adminList').innerHTML='';return}
  const pend=ADM.filter(o=>o.status==='pending'),done=ADM.filter(o=>o.status!=='pending');
  const orgRow=o=>`<div class="req"><b>${esc(o.name||'(no name)')}</b><span class="note">${esc(o.email)} · joined ${esc(new Date(o.signed_up).toLocaleDateString())}</span>${o.status==='pending'?`<span class="tag amb">Waiting</span><button type="button" class="bn small" data-orgok="${esc(o.id)}">Approve</button><button type="button" class="ghost small" data-orgno="${esc(o.id)}">Decline</button>`:o.status==='approved'?`<span class="tag g">Approved</span><button type="button" class="ghost small" data-orgno="${esc(o.id)}">Revoke</button>`:`<span class="tag x">Declined</span><button type="button" class="ghost small" data-orgok="${esc(o.id)}">Approve instead</button>`}</div>`;
  const reps=REPORTS.map(r=>{const l=LIST.find(x=>x.id===r.listing_id);return `<div class="req"><b>${l?`<a class="plink" href="#l-${esc(l.id)}">${esc(l.title)}</a>`:'(post already removed)'}</b><span class="note">${l?esc(l.org)+' · ':''}“${esc(r.reason)}” · ${esc(new Date(r.created_at).toLocaleDateString())}</span>${l?`<button type="button" class="ghost small" data-admdel="${esc(l.id)}">Remove post</button>`:''}<button type="button" class="ghost small" data-repok="${esc(r.id)}">Dismiss</button></div>`}).join('');
  $('adminList').innerHTML=adminStats()+fundCard()+`<div class="drow"><div class="dtop">${collBtn('adm:orgs')}<div><h3>Organizers</h3><div class="dmeta">New organizers can’t post until you approve them.</div></div>${pend.length?`<span class="dstat" style="background:#fff1d6;color:#8a4b00">${pend.length} waiting</span>`:''}</div>
      <div data-collbody="adm:orgs"${isColl('adm:orgs')?' hidden':''}>${pend.map(orgRow).join('')||'<div class="note2">No one is waiting for approval.</div>'}
      ${done.length?`<details><summary class="note2">All organizers (${done.length})</summary>${done.map(orgRow).join('')}</details>`:''}</div></div>
    <div class="drow"><div class="dtop">${collBtn('adm:reps')}<div><h3>Reported posts</h3><div class="dmeta">Look at the post, then remove it or dismiss the report.</div></div>${REPORTS.length?`<span class="dstat" style="background:#fff1d6;color:#8a4b00">${REPORTS.length} open</span>`:''}</div><div data-collbody="adm:reps"${isColl('adm:reps')?' hidden':''}>${reps||'<div class="note2">No reports. ✓</div>'}</div></div>
    ${peopleCard()}
    ${orgsCard()}
    ${cardOrdersCard()}${squareTestCard()}
    ${pendingCard()}
    <div class="drow"><div class="dtop">${collBtn('adm:add')}<div><h3>Add an organizer</h3><div class="dmeta">They get an email invitation and are approved automatically when they sign up as an Organizer with that email.</div></div>${OINV.filter(i=>!i.claimed_by).length?`<span class="dstat">${OINV.filter(i=>!i.claimed_by).length} invited</span>`:''}</div>
      <div data-collbody="adm:add"${isColl('adm:add')?' hidden':''}>
      <form id="oiForm" class="grid2" novalidate style="margin-top:6px">
        <label>Their name<input name="name" maxlength="80" placeholder="e.g. Pat Smith"></label>
        <label>Their email *<input name="email" type="email" maxlength="120" required placeholder="chair@example.com"></label>
        <label>Organization<input name="org" maxlength="80" placeholder="e.g. Warrington Fire Company"></label>
        <label>Note (optional)<input name="note" maxlength="500" placeholder="A line for the email"></label>
        <div class="full row"><button type="submit" class="btn primary">Send invitation</button><span class="note" id="oiMsg" role="status"></span></div>
      </form>
      ${OINV.length?`<div style="margin-top:10px">${OINV.map(i=>`<div class="req"><b>${esc(i.name||i.email)}</b><span class="note">${i.name?esc(i.email)+' · ':''}${i.org?esc(i.org)+' · ':''}invited ${esc(new Date(i.created_at).toLocaleDateString())}</span>${i.claimed_by?'<span class="tag g">Joined</span>':`<span class="tag amb">Invited</span><button type="button" class="ghost small" data-oicancel="${esc(i.id)}">Cancel</button>`}</div>`).join('')}</div>`:''}
      </div></div>`;
}
{const _rr3=renderRole;renderRole=function(){_rr3();renderAdmin()}}
document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.orgok||t.dataset.orgno){const id=t.dataset.orgok||t.dataset.orgno;
    if(t.dataset.orgno&&t.dataset.sure!=='1'){t.dataset.sure='1';t.textContent='Tap again to '+(t.textContent==='Revoke'?'revoke':'decline');return}
    act(()=>q(sb.from('organizer_approvals').upsert({user_id:id,status:t.dataset.orgok?'approved':'declined',decided_by:me,decided_at:new Date().toISOString()},{onConflict:'user_id'})));return}
  if(t.dataset.admdel){if(t.dataset.sure!=='1'){t.dataset.sure='1';t.textContent='Tap again to remove the post';return}act(()=>q(sb.from('listings').delete().eq('id',t.dataset.admdel)));return}
  if(t.dataset.repok){act(()=>q(sb.from('reports').delete().eq('id',t.dataset.repok)))}
  if(t.dataset.oicancel){if(t.dataset.sure!=='1'){t.dataset.sure='1';t.textContent='Tap again to cancel';return}act(()=>q(sb.from('organizer_invites').delete().eq('id',t.dataset.oicancel)))}
});
document.addEventListener('submit',async e=>{if(e.target.id!=='oiForm')return;e.preventDefault();const f=e.target,v=n=>f.elements[n].value.trim(),msg=$('oiMsg');
  const email=v('email');if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){msg.textContent='Enter a valid email address.';f.elements.email.focus();return}
  if(OINV.some(i=>i.email.toLowerCase()===email.toLowerCase())){msg.textContent='That email has already been invited.';return}
  const btn=f.querySelector('button[type=submit]');btn.disabled=true;msg.textContent='Sending…';
  const {error}=await sb.from('organizer_invites').insert({email,name:v('name')||null,org:v('org')||null,note:v('note')||null,invited_by:me});
  btn.disabled=false;if(error){msg.textContent=/organizer_invites/.test(error.message||'')&&/exist|schema/.test(error.message||'')?'Run supabase/admin_invites.sql in Supabase first.':'Couldn’t send: '+friendly(error.message);return}
  status('Invitation sent to '+email+'.');loadAll()});

document.addEventListener('submit',async e=>{if(e.target.id!=='qoForm')return;e.preventDefault();const f=e.target,msg=$('qoMsg'),name=f.elements.name.value.trim(),email=f.elements.email.value.trim();
  if(!name){msg.textContent='Enter the organization’s name.';f.elements.name.focus();return}
  const btn=f.querySelector('button[type=submit]');btn.disabled=true;msg.textContent='Adding…';
  const {data,error}=await sb.rpc('admin_add_org',{p_name:name,p_email:email||null});btn.disabled=false;
  if(error){msg.textContent=/admin_add_org/.test(error.message||'')&&/function|schema/.test(error.message||'')?'Run supabase/admin_add_org.sql in Supabase first.':friendly(error.message);return}
  status(data==='invited'?name+' added. An invitation was emailed to '+email+'.':name+' added'+(email?' to '+email+'’s account':'')+'.');loadAll()});
// ── Dashboard grouped by organization, and organization logos ──────────────
const orgKey=l=>String(l.org||'').trim().toLowerCase();
function orgLogo(key){const l=LIST.filter(x=>isMine(x)&&orgKey(x)===key&&x.image_url).sort((a,b)=>b.createdAt-a.createdAt)[0];return l?l.image_url:null}
function groupByOrg(list,rowFn){
  const groups=new Map();for(const l of list){const k=orgKey(l);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(l)}
  if(!groups.size)return '';
  return [...groups.entries()].map(([k,ls])=>{const logo=orgLogo(k),ck='org:'+k,c=isColl(ck);
    return `<button type="button" class="orghead" data-coll="${esc(ck)}" aria-expanded="${!c}">${logo?`<img class="dthumb" src="${esc(logo)}" alt="">`:`<span class="orginit">${esc(initials(ls[0].org))}</span>`}<div><b>${esc(ls[0].org)}</b><span class="note">${ls.length} fundraiser${ls.length===1?'':'s'}</span></div><span class="chev" aria-hidden="true"></span></button><div class="orgbody" data-collbody="${esc(ck)}"${c?' hidden':''}>`+ls.map(rowFn).join('')+'</div>'}).join('');
}
// Reuse the organization's logo when posting a new fundraiser for it.
$('fOrg').addEventListener('change',()=>{if(editingId||fImgBlob!==undefined)return;const u=orgLogo(orgKey({org:$('fOrg').value}));fImgCurrent=u;showFImg(u)});

// ── Share a fundraiser ──────────────────────────────────────────────────────
const linkFor=l=>location.origin+location.pathname+'#l-'+l.id;
document.addEventListener('click',async e=>{const t=e.target.closest('[data-share]');if(!t)return;
  const l=LIST.find(x=>x.id===t.dataset.share);if(!l)return;
  const url=linkFor(l),text=`${l.title} · ${l.org}${l.eventDate?' · '+fmtDate(l.eventDate):''}. Help out on Hometown Match:`;
  try{if(navigator.share){await navigator.share({title:l.title,text,url});return}}catch(err){if(err?.name==='AbortError')return}
  document.querySelector('.sharepop')?.remove();
  const u=encodeURIComponent(url),tx=encodeURIComponent(text+' '+url),pop=document.createElement('div');pop.className='sharepop';pop.setAttribute('role','dialog');pop.setAttribute('aria-label','Share this fundraiser');
  pop.innerHTML=`<b>Share this fundraiser</b><a href="https://www.facebook.com/sharer/sharer.php?u=${u}" target="_blank" rel="noopener">Facebook</a><a href="sms:?&body=${tx}">Text message</a><a href="mailto:?subject=${encodeURIComponent(l.title)}&body=${tx}">Email</a><button type="button" data-copyshare>Copy link</button><button type="button" class="x" data-closeshare aria-label="Close">✕</button>`;
  pop.dataset.url=url;t.insertAdjacentElement('afterend',pop);pop.querySelector('a').focus();
});
document.addEventListener('click',async e=>{const c=e.target.closest('[data-copyshare],[data-closeshare]');if(!c)return;const pop=c.closest('.sharepop');
  if(c.matches('[data-closeshare]')){pop.remove();return}
  try{await navigator.clipboard.writeText(pop.dataset.url);c.textContent='Link copied ✓'}catch{window.prompt('Copy this link to share:',pop.dataset.url)}});
function routeListing(){const m=location.hash.match(/^#l-([0-9a-f-]{36})$/i);if(!m)return;const el=document.getElementById('l-'+m[1]);if(!el)return;
  setTimeout(()=>{el.scrollIntoView({block:'start'});el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),2400)},80)}

// ── Organization pages and saved sponsorship levels ─────────────────────────
let ORGP={},opLogo,opCover;
const slugify=t=>String(t||'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,50);
const orgPageUrl=p=>location.origin+location.pathname+'#org-'+p.slug;
function orgLink(l){const p=ORGP[l.uid];return p?`<a class="plink" href="#org-${esc(p.slug)}">${esc(l.org)}</a>`:esc(l.org)}
function renderOrgCard(){
  const box=$('orgCard');if(viewRole()!=='organizer'){box.innerHTML='';$('orgBar').innerHTML='';return}
  const p=ORGP[ACT||me];
  {const bar=$('orgBar'),ae=document.activeElement;if(!(ae&&bar.contains(ae)&&ae.matches('input')))bar.innerHTML=orgSwitchHtml()}
  box.innerHTML=(p?`<div class="pcard"><div class="logoprev">${p.logo_url?`<img src="${esc(p.logo_url)}" alt="">`:esc(initials(p.name))}</div><div style="flex:1;min-width:0"><h3 style="margin:0">${esc(p.name)}</h3><div class="note2">hometownmatch.org/#org-${esc(p.slug)} · ${(p.levels||[]).length} sponsorship level${(p.levels||[]).length===1?'':'s'}</div></div><div class="dacts"><button type="button" class="btn outline" data-editorg="1">Edit page</button><a class="btn outline" href="#org-${esc(p.slug)}">View page</a><button type="button" class="btn primary" data-shareorg="${esc(p.owner)}">Share page</button></div></div>`
    :`<div class="dempty" style="margin-bottom:12px"><b>Create your organization page</b><span>Your own page with a link to share: logo, cover photo, about us, upcoming events, sponsorship levels and the businesses that gave.</span><button class="btn primary" data-editorg="1">Create page</button></div>`);
  box.insertAdjacentHTML('beforeend',mailCard(ACT||me,'org'));
  box.insertAdjacentHTML('beforeend',orgPendCard());
}
function addLevelRow(name='',price='',spots=0,benefits=''){const d=document.createElement('div');d.className='tirow';d.innerHTML=`<input aria-label="Level name" maxlength="30" placeholder="Level name" value="${esc(name)}"><input aria-label="Price" type="number" min="0" step="1" placeholder="Price $" value="${esc(price)}"><input aria-label="Spots" type="number" min="0" max="500" value="${esc(spots)}"><button type="button" class="ghost small" data-rmlevel>Remove</button><textarea aria-label="What this level gets" rows="2" maxlength="400" placeholder="What this level gets">${esc(benefits)}</textarea>`;$('opLevels').appendChild(d)}
$('opAddLevel').onclick=()=>addLevelRow();
const prevImg=(id,u)=>{$(id).innerHTML=u?`<img src="${esc(u)}" alt="">`:''};
function openOrgForm(){const owner=ACT||me,p=ORGP[owner]||{},last=LIST.filter(l=>l.uid===owner).sort((a,b)=>b.createdAt-a.createdAt)[0];
  $('opName').value=p.name||last?.org||'';$('opSlug').value=p.slug||slugify(p.name||last?.org||'');$('opTown').value=p.town||last?.town||'';$('opZip').value=p.zip||'';$('opEmail').value=p.contact_email||myEmail||'';
  $('opAbout').value=p.about||'';$('opPhone').value=p.phone||'';$('opWebsite').value=(p.website||'').replace(/^https:\/\//,'');$('opFacebook').value=(p.facebook||'').replace(/^https:\/\//,'');$('opInstagram').value=(p.instagram||'').replace(/^https:\/\//,'');
  opLogo=undefined;opCover=undefined;prevImg('opLogoPrev',p.logo_url||orgLogo(orgKey({org:$('opName').value})));prevImg('opCoverPrev',p.cover_url);
  $('opLevels').innerHTML='';const lv=p.levels?.length?p.levels:DEF_TIERS.map(([name,price,spots,benefits])=>({name,price,spots,benefits}));lv.forEach(t=>addLevelRow(t.name,t.price,t.spots,t.benefits));
  $('opMsg').textContent='';$('opForm').hidden=false;setTimeout(()=>{$('opForm').scrollIntoView({block:'start'});$('opName').focus()},50)}
$('opName').addEventListener('input',()=>{if(!ORGP[ACT||me])$('opSlug').value=slugify($('opName').value)});
$('opCancel').onclick=()=>{$('opForm').hidden=true};
$('opLogoRm').onclick=()=>{opLogo=null;prevImg('opLogoPrev',null)};$('opCoverRm').onclick=()=>{opCover=null;prevImg('opCoverPrev',null)};
async function readImg(f,max,png){const img=await createImageBitmap(f),s=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);if(png)return await new Promise(r=>c.toBlob(r,'image/png'));return await new Promise(r=>c.toBlob(r,'image/webp',.85))||await new Promise(r=>c.toBlob(r,'image/png'))}
$('opLogo').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{opLogo=await readImg(f,900,true);prevImg('opLogoPrev',URL.createObjectURL(opLogo))}catch{$('opMsg').textContent='That image could not be read.'}};
$('opCover').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{opCover=await readImg(f,1600);prevImg('opCoverPrev',URL.createObjectURL(opCover))}catch{$('opMsg').textContent='That image could not be read.'}};
async function upImg(blob){const path=`${me}/${uid4()}.${blob.type==='image/png'?'png':'webp'}`;const up=await sb.storage.from('event-images').upload(path,blob,{contentType:blob.type});if(up.error)throw up.error;return sb.storage.from('event-images').getPublicUrl(path).data.publicUrl}
$('opForm').addEventListener('submit',async e=>{e.preventDefault();const v=id=>$(id).value.trim(),owner=ACT||me,p=ORGP[owner]||{};
  const slug=slugify(v('opSlug'));if(!v('opName')){$('opMsg').textContent='Add your organization name.';return}
  if(slug.length<3){$('opMsg').textContent='Choose a page link of at least 3 letters or numbers.';return}
  const web=v('opWebsite')?safeUrl(v('opWebsite')):'',fb=social(v('opFacebook'),'facebook.com'),ig=social(v('opInstagram'),'instagram.com');
  if(v('opWebsite')&&!web||v('opFacebook')&&!fb||v('opInstagram')&&!ig){$('opMsg').textContent='Check the website and social links.';return}
  if(v('opEmail')&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('opEmail'))){$('opMsg').textContent='Check the contact email.';return}
  const levels=[...$('opLevels').querySelectorAll('.tirow')].map(r=>{const i=r.querySelectorAll('input');return {id:uid4(),name:i[0].value.trim(),price:Math.max(0,+i[1].value||0),spots:Math.max(0,+i[2].value||0),benefits:r.querySelector('textarea').value.trim()}}).filter(t=>t.name).slice(0,12);
  if(v('opZip')&&!/^\d{5}$/.test(v('opZip'))){$('opMsg').textContent='Enter a 5-digit ZIP code.';return}
  $('opMsg').textContent='Saving…';
  try{let logo=p.logo_url||(opLogo===undefined?orgLogo(orgKey({org:v('opName')})):null),cover=p.cover_url||null;
    if(opLogo===null)logo=null;else if(opLogo)logo=await upImg(opLogo);
    if(opCover===null)cover=null;else if(opCover)cover=await upImg(opCover);
    await q(sb.from('org_profiles').upsert({owner,slug,...(v('opZip')||p.zip?{zip:v('opZip')||null}:{}),name:v('opName'),town:v('opTown')||null,about:v('opAbout')||null,logo_url:logo,cover_url:cover,contact_email:v('opEmail')||null,phone:v('opPhone')||null,website:web||null,facebook:fb||null,instagram:ig||null,levels,updated_at:new Date().toISOString()},{onConflict:'owner'}));
    $('opForm').hidden=true;await loadAll();status('Your organization page is saved. Share the link: hometownmatch.org/#org-'+slug)}
  catch(err){const m=err.message||'';$('opMsg').textContent=/'zip' column/.test(m)?'ZIP codes aren’t switched on yet (run zip_codes.sql). Clear the ZIP and save again.':/org_profiles_slug_key|duplicate/i.test(m)?'That page link is taken. Try another.':/org_profiles|relation/i.test(m)?'Organization pages aren’t switched on yet.':'Could not save: '+m}
});
function showOrg(owner){const p=ORGP[owner];if(!p)return;
  const ls=LIST.filter(l=>l.uid===owner),up=ls.filter(l=>l.status!=='done'&&l.kind!=='event'||(l.kind==='event'&&l.status!=='done'&&(l.eventDate||'')>=today)),past=ls.filter(l=>l.kind==='event'&&(l.status==='done'||(l.eventDate||'')<today));
  const ids=new Set(ls.map(l=>l.id)),gv=givers(),sup={};
  for(const pl of PL)if(ids.has(pl.listingId)&&pl.state==='received'){const s=sup[gkey(pl)]??={uid:pl.uid,org:BPF[pl.uid]?.name||pl.org,total:0};s.total++}
  const sups=Object.values(sup).sort((a,b)=>b.total-a.total);
  const link=(u,t)=>u?`<a class="btn outline small" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${t}</a>`:'';
  const card=l=>`<a class="ocard" href="#l-${esc(l.id)}" data-closeorg>${l.image_url?`<img class="dthumb" src="${esc(l.image_url)}" alt="">`:''}<span><b>${esc(l.title)}</b><small>${esc(KIND[l.kind]||'')}${l.eventDate?' · '+esc(fmtDate(l.eventDate)):''}${l.town?' · '+esc(l.town):''}</small></span></a>`;
  const season=up.find(l=>l.kind==='season');
  const joinBox=(!me||myRole==='family')?`<div class="ojoin" id="orgJoin"><b>Families: volunteer with ${esc(p.name)}</b>${me&&rows.memberships.some(m=>m.org_owner===owner&&m.member===me)?'<span class="note2">You’ve already asked to join, or you’re already a member.</span>':`<div class="grid2"><label>Family name<input data-ojname maxlength="60" placeholder="e.g. The Garcia family"></label><label>Phone (optional)<input data-ojphone maxlength="40"></label></div><div class="row" style="margin:0"><button type="button" class="btn primary" data-orgjoin="${esc(owner)}">Ask to join as a family</button><span class="err" data-ojerr></span></div>`}</div>`:'';
  $('orgSheet').innerHTML=`<div class="ohero" style="${p.cover_url?`background-image:url('${esc(p.cover_url)}')`:''}"><div class="oheroin"><div class="blogo">${p.logo_url?`<img src="${esc(p.logo_url)}" alt="">`:esc(initials(p.name))}</div><div style="min-width:0"><h2 id="orgTitle">${esc(p.name)}</h2><p>${esc(p.town||'')}${p.town?' · ':''}Local fundraising on Hometown Match</p></div></div><button type="button" class="bclose" data-closeorg aria-label="Close">×</button></div>
  <div class="bbody">
    <div class="olinks"><button type="button" class="btn primary small" data-shareorg="${esc(owner)}">Share this page</button>${p.contact_email?`<a class="btn outline small" href="mailto:${esc(p.contact_email)}">Email us</a>`:''}${p.phone?`<a class="btn outline small" href="tel:${esc(p.phone.replace(/[^\d+]/g,''))}">${esc(p.phone)}</a>`:''}${p.website?link(p.website,esc(p.website.replace(/^https:\/\/(www\.)?/,'').replace(/\/$/,''))+' \u2197'):''}${link(p.facebook,'Facebook')}${link(p.instagram,'Instagram')}</div>
    ${p.about?`<p style="margin:0;font-size:17px;white-space:pre-wrap">${esc(p.about)}</p>`:''}
    <div class="osec"><h3>Upcoming</h3>${up.length?`<div class="ocards">${up.map(card).join('')}</div>`:'<p class="note2" style="margin:0">No upcoming fundraisers right now. Check back soon!</p>'}</div>
    ${(p.levels||[]).length?`<div class="osec"><h3>Sponsorship levels</h3><div class="olevels">${p.levels.map(t=>{const lv=/gold|platinum/i.test(t.name)?'gold':/silver/i.test(t.name)?'silver':/bronze/i.test(t.name)?'bronze':'';return `<div class="tc ${lv}"><h4>${esc(t.name)}</h4><div class="price">${money(+t.price||0)}</div>${t.benefits?`<p>${esc(t.benefits)}</p>`:''}${+t.spots?`<span class="note2">${+t.spots} spot${+t.spots===1?'':'s'}</span>`:''}</div>`}).join('')}</div>
      <p class="note2" style="margin:10px 0 0">${season?`<a href="#l-${esc(season.id)}" data-closeorg>Become a sponsor for ${esc(season.title)}</a>`:p.contact_email?`Interested? <a href="mailto:${esc(p.contact_email)}">Email us</a> to become a sponsor.`:'Interested? Contact us to become a sponsor.'}</p></div>`:''}
    ${sups.length?`<div class="osec"><h3>Thank you to these local businesses</h3><div class="osup">${sups.map(s=>{const g=gv.find(x=>s.uid?x.uid===s.uid:!x.uid&&x.org.trim().toLowerCase()===s.org.trim().toLowerCase());const in_=`${g?cup(g.trophy.color,16):''}${esc(s.org)}`;return s.uid?`<a href="#biz-${esc(s.uid)}" data-closeorg>${in_}</a>`:`<span>${in_}</span>`}).join('')}</div></div>`:''}
    ${joinBox}
    ${past.length?`<div class="osec"><h3>Past fundraisers</h3><div class="ocards">${past.map(card).join('')}</div></div>`:''}
  </div>`;
  $('orgView').hidden=false;document.body.style.overflow='hidden';
}
function closeOrg(){$('orgView').hidden=true;document.body.style.overflow='';if(/^#org-/.test(location.hash))history.replaceState(null,'',location.pathname+location.search)}
function routeOrg(){const m=location.hash.match(/^#org-([a-z0-9-]{3,50})$/);if(!m)return;const p=Object.values(ORGP).find(o=>o.slug===m[1]);if(p)showOrg(p.owner)}
window.addEventListener('hashchange',()=>{if(!/^#org-/.test(location.hash)&&!$('orgView').hidden)closeOrg();routeOrg()});
{const _rr4=renderRole;renderRole=function(){_rr4();renderOrgCard()}}
$('orgView').addEventListener('click',e=>{if(e.target===$('orgView'))closeOrg()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('orgView').hidden)closeOrg()});
document.addEventListener('click',async e=>{const t=e.target.closest('button,a');if(!t)return;
  if('closeorg' in t.dataset){if(t.tagName==='A'){$('orgView').hidden=true;document.body.style.overflow='';return}closeOrg();return}
  if('rmlevel' in t.dataset){t.closest('.tirow').remove();return}
  if(t.dataset.editorg){openOrgForm();return}
  if(t.dataset.shareorg){const p=ORGP[t.dataset.shareorg];if(!p)return;const url=orgPageUrl(p);
    try{if(navigator.share){await navigator.share({title:p.name,text:`${p.name} on Hometown Match: upcoming fundraisers and ways to help.`,url});return}}catch(err){if(err?.name==='AbortError')return}
    try{await navigator.clipboard.writeText(url);const o=t.textContent;t.textContent='Link copied ✓';setTimeout(()=>{t.textContent=o},2500)}catch{window.prompt('Copy this link to share:',url)}return}
  if(t.dataset.orgjoin){const box=$('orgJoin'),er=box.querySelector('[data-ojerr]');
    if(!me){closeOrg();openAuth('up');const r=document.querySelector('input[name=aRole][value=family]');if(r)r.checked=true;return}
    const fam=box.querySelector('[data-ojname]').value.trim(),ph=box.querySelector('[data-ojphone]').value.trim();if(!fam){er.textContent='Add your family name.';return}
    t.disabled=true;try{await q(sb.from('memberships').insert({org_owner:t.dataset.orgjoin,family:fam,phone:ph||null}));await loadAll();showOrg(t.dataset.orgjoin);status('Request sent. You’ll get an email when you’re approved.')}
    catch(err){er.textContent=/duplicate|unique/i.test(err.message||'')?'You already asked to join.':'Could not send: '+friendly(err.message||'');t.disabled=false}}
});

// ── Event templates and copying a past event ────────────────────────────────
function fillTplOptions(){
  const order=['bingo','poker','golf','run','soccer','dinner','trivia','raffle','breakfast','carwash','bbq','auction','carnival','gameday','blank'];
  const mineEv=LIST.filter(l=>isMine(l)&&l.kind==='event').sort((a,b)=>String(b.eventDate).localeCompare(String(a.eventDate)));
  $('fEtype').innerHTML='<option value="">Other</option>'+order.filter(k=>k!=='blank').map(k=>`<option value="${k}">${esc(TPL[k].label)}</option>`).join('');
  $('fTpl').innerHTML=`<optgroup label="Start from a template">${order.map(k=>`<option value="${k}">${esc(TPL[k].label)}</option>`).join('')}</optgroup>`
    +(mineEv.length?`<optgroup label="Copy one of your events">${mineEv.map(l=>`<option value="copy:${esc(l.id)}">${esc(l.title)}${l.eventDate?' ('+esc(fmtDate(l.eventDate))+')':''}</option>`).join('')}</optgroup>`:'');
}
function copyEvent(id){const l=LIST.find(x=>x.id===id);if(!l)return;
  const set=(i,v)=>{$(i).value=v??''};
  set('fOrg',l.org);set('fTown',l.town);set('fTitle',l.title);set('fAmt',+l.amount||'');set('fContact',l.contact);set('fDetails',l.details);
  set('fTime',/^\d{1,2}:\d{2}$/.test(l.time||'')?l.time:'');set('fVenue',l.venue);set('fPerks',l.perks);set('fEDate','');set('fEtype',l.etype);
  $('fItems').innerHTML='';(l.items||[]).forEach(it=>addItemRow(it.name,it.cat,it.qty));if(!(l.items||[]).length)addItemRow();
  $('fShifts').innerHTML='';(l.shifts||[]).forEach(s=>addShiftRow(s.job,s.time,s.spots));
  fImgBlob=undefined;fImgCurrent=l.image_url||null;showFImg(fImgCurrent);
  $('formHint').textContent='Copied from '+l.title+'. Set the new date, check the details, then tap Post.';
  setTimeout(()=>$('fEDate').focus(),50);
}
document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t||!t.dataset.copyev)return;
  if(!canPost()){status('Your organizer account is waiting for approval.');return}
  openForm('event');$('fTpl').value='copy:'+t.dataset.copyev;applyTpl('copy:'+t.dataset.copyev);setTimeout(()=>$('form').scrollIntoView({block:'start'}),60)});

// ── QR code for each fundraiser: scan to open it; download or print a flyer ──
let qrLib=null;
function loadQR(){return qrLib||(qrLib=new Promise((ok,no)=>{const s=document.createElement('script');
  s.src='https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';s.onload=()=>ok(window.qrcode);s.onerror=()=>{qrLib=null;no(new Error('QR'))};document.head.appendChild(s)}))}
function qrModules(url){const q=window.qrcode(0,'M');q.addData(url);q.make();return q}
function qrSvg(q,px){const n=q.getModuleCount(),m=4,t=n+m*2;let d='';
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))d+=`M${c+m} ${r+m}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t} ${t}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="${t}" height="${t}" fill="#fff"/><path d="${d}" fill="#0b1e4a"/></svg>`}
function qrPng(q,size){const n=q.getModuleCount(),m=4,t=n+m*2,s=Math.max(1,Math.floor(size/t)),cv=document.createElement('canvas');cv.width=cv.height=t*s;
  const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);g.fillStyle='#0b1e4a';
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))g.fillRect((c+m)*s,(r+m)*s,s,s);return cv.toDataURL('image/png')}
const fileName=s=>String(s||'fundraiser').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,50)||'fundraiser';
async function openQR(id){const l=LIST.find(x=>x.id===id);if(!l)return;
  try{await loadQR()}catch{status('Could not load the QR code. Check your connection and try again.');return}
  const url=linkFor(l),q=qrModules(url),when=[l.eventDate?fmtDate(l.eventDate):'',l.time||'',l.venue||''].filter(Boolean).join(' · ');
  $('qrSheet').innerHTML=`<div class="qrbox"><button type="button" class="bclose" data-qrclose aria-label="Close">✕</button>
    <h2 id="qrTitle">${esc(l.title)}</h2><p class="note2">${esc(l.org)}${when?' · '+esc(when):''}</p>
    <div class="qrimg">${qrSvg(q,260)}</div>
    <p class="note2">Scan with a phone camera to open this fundraiser on Hometown Match.</p>
    <p class="qrurl">${esc(url.replace(/^https?:\/\//,''))}</p>
    <div class="qracts"><button type="button" class="btn primary" data-qrprint="${esc(l.id)}">Print a flyer</button><a class="btn outline" download="${esc(fileName(l.title))}-qr.png" href="${qrPng(q,1200)}">Download image</a><button type="button" class="btn outline" data-share="${esc(l.id)}">Share link</button></div></div>`;
  $('qrView').hidden=false;document.body.style.overflow='hidden';setTimeout(()=>$('qrSheet').querySelector('.bclose')?.focus(),30)}
function closeQR(){$('qrView').hidden=true;document.body.style.overflow=''}
function printQR(id){const l=LIST.find(x=>x.id===id);if(!l||!window.qrcode)return;const url=linkFor(l),q=qrModules(url);
  const when=[l.eventDate?new Date(l.eventDate+'T12:00').toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'}):'',l.time||'',l.venue||''].filter(Boolean).map(esc).join('<br>');
  const w=window.open('','_blank');if(!w){status('Allow pop-ups to print the flyer.');return}
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(l.title)}</title><style>
    @page{margin:.6in}body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0b1e4a;text-align:center;margin:0}
    .org{font-size:20px;color:#5d6b82;margin:10px 0 4px}h1{font-size:40px;margin:0 0 12px;line-height:1.1}.when{font-size:20px;line-height:1.5;margin-bottom:18px}
    .qr svg{width:4.2in;height:4.2in}.cta{font-size:26px;font-weight:700;margin:14px 0 6px}.url{font-size:15px;color:#5d6b82;word-break:break-all}
    .foot{margin-top:26px;font-size:14px;color:#5d6b82;display:flex;align-items:center;justify-content:center;gap:8px}.foot img{width:28px;height:28px}</style></head><body>
    ${l.image_url?`<img src="${esc(l.image_url)}" alt="" style="max-height:1.3in;max-width:3in;object-fit:contain">`:''}
    <div class="org">${esc(l.org)}</div><h1>${esc(l.title)}</h1>${when?`<div class="when">${when}</div>`:''}
    <div class="qr">${qrSvg(q,400)}</div><div class="cta">Scan to help out</div><div class="url">${esc(url.replace(/^https?:\/\//,''))}</div>
    <div class="foot"><img src="${esc(location.origin+location.pathname.replace(/[^/]*$/,''))}icon.svg" alt="">Hometown Match · Local fundraising</div>
    <script>window.onload=()=>setTimeout(()=>window.print(),300)<\/script></body></html>`);w.document.close()}
document.addEventListener('click',e=>{const t=e.target.closest('[data-qr],[data-qrclose],[data-qrprint]');if(!t)return;
  if(t.dataset.qr)openQR(t.dataset.qr);else if(t.dataset.qrprint)printQR(t.dataset.qrprint);else closeQR()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('qrView').hidden)closeQR()});
$('qrView').addEventListener('click',e=>{if(e.target===$('qrView'))closeQR()});

// ── Collapsible dashboard sections, organizations and pages (remembered on this device) ──
let COLL=new Set();try{COLL=new Set(JSON.parse(localStorage.getItem('hm-collapsed')||'[]'))}catch{}
const isColl=k=>COLL.has(k);
const collBtn=k=>`<button type="button" class="collbtn" data-coll="${esc(k)}" aria-expanded="${!isColl(k)}" title="Show or hide"><span class="chev" aria-hidden="true"></span></button>`;
function setColl(k,c){c?COLL.add(k):COLL.delete(k);try{localStorage.setItem('hm-collapsed',JSON.stringify([...COLL]))}catch{}
  document.querySelectorAll('[data-collbody]').forEach(el=>{if(el.dataset.collbody===k)el.hidden=c});
  document.querySelectorAll('[data-coll]').forEach(el=>{if(el.dataset.coll===k)el.setAttribute('aria-expanded',String(!c))})}
function applySecColl(){document.querySelectorAll('[data-collsec]').forEach(el=>{const k=el.dataset.collsec,c=isColl(k);el.querySelector('[data-coll]')?.setAttribute('aria-expanded',String(!c))});
  document.querySelectorAll('[data-collbody]').forEach(el=>{if(el.dataset.collbody.startsWith('sec:'))el.hidden=isColl(el.dataset.collbody)})}
document.addEventListener('click',e=>{const t=e.target.closest('[data-coll]');if(!t)return;e.preventDefault();setColl(t.dataset.coll,!isColl(t.dataset.coll))});
applySecColl();

// ── One-page day-of-event sheet: details, sponsors and gifts, volunteers, checklist ──
async function daySheet(id){const l=LIST.find(x=>x.id===id);if(!l)return;
  const w=window.open('','_blank');if(!w){status('Allow pop-ups to print the day-of sheet.');return}
  w.document.write('<p style="font-family:system-ui;padding:20px">Preparing the day-of sheet…</p>');
  let qr='';try{await loadQR();qr=qrSvg(qrModules(linkFor(l)),110)}catch{}
  const ST={received:'✓ Received',accepted:'Accepted',pending:'Waiting for answer'};
  const ps=PL.filter(p=>p.listingId===l.id&&p.state!=='declined').sort((a,b)=>a.org.localeCompare(b.org));
  const val=p=>+p.amount>0?money(+p.amount):'';
  const pRow=p=>`<tr><td><b>${esc(p.org)}</b>${p.tagline?`<div class="s">${esc(p.tagline)}</div>`:''}</td><td>${esc([(l.items||[]).find(i=>i.id===p.itemId)?.name||p.tierName||CN[p.cat]||'',p.qty>1?'× '+(+p.qty):''].filter(Boolean).join(' '))}${p.message?`<div class="s">${esc(p.message)}</div>`:''}</td><td class="n">${val(p)}</td><td>${esc(p.contact||'')}</td><td class="${p.state}">${ST[p.state]||''}</td><td class="box"></td></tr>`;
  const head='<tr><th>Business</th><th>What they’re giving</th><th class="n">Value</th><th>Contact</th><th>Status</th><th class="box">Here</th></tr>';
  let gifts='';
  if(l.kind==='season'){
    gifts=(l.tiers||[]).map(t=>{const s=ps.filter(p=>p.tierId===t.id);return `<h3>${esc(t.name)} · ${money(+t.price||0)} <span class="s">${s.length}${+t.spots?' of '+(+t.spots):''} sponsors${t.benefits?' · '+esc(t.benefits):''}</span></h3>${s.length?`<table>${head}${s.map(pRow).join('')}</table>`:'<p class="s">No sponsors yet.</p>'}`}).join('');
    const other=ps.filter(p=>!(l.tiers||[]).some(t=>t.id===p.tierId));
    if(other.length)gifts+=`<h3>Other sponsors and gifts</h3><table>${head}${other.map(pRow).join('')}</table>`;
  }else{
    const items=l.items||[];
    gifts=items.map(it=>{const s=ps.filter(p=>p.itemId===it.id),got=s.reduce((n,p)=>n+(+p.qty||1),0);
      return `<h3>${esc(it.name)} <span class="s">${+it.qty===0?got+' pledged · no limit':`${got} of ${+it.qty||1} pledged${got<(+it.qty||1)?' · still need '+((+it.qty||1)-got):' · covered ✓'}`}</span></h3>${s.length?`<table>${head}${s.map(pRow).join('')}</table>`:''}`}).join('');
    const other=ps.filter(p=>!items.some(i=>i.id===p.itemId));
    if(other.length)gifts+=`<h3>Other gifts</h3><table>${head}${other.map(pRow).join('')}</table>`;
  }
  const phones=Object.fromEntries(rows.memberships.filter(m=>m.org_owner===l.uid).map(m=>[m.family,m.phone||'']));
  const jobs=(l.shifts||[]).map(s=>{const su=rows.signups.filter(x=>x.listing_id===l.id&&x.shift_id===s.id&&x.status!=='declined'),open=Math.max(0,(+s.spots||0)-su.length);
    return `<tr><td><b>${esc(s.job)}</b></td><td>${esc(s.time||'')}</td><td>${su.map(x=>`${esc(x.family)}${x.status==='pending'?' (not approved yet)':''}${phones[x.family]?' · '+esc(phones[x.family]):''}`).join('<br>')||'<span class="s">No one yet</span>'}${open?`<div class="s">${open} open spot${open===1?'':'s'}</div>`:''}</td><td class="box"></td></tr>`}).join('');
  const total=ps.reduce((n,p)=>n+(+p.amount||0),0),rec=ps.filter(p=>p.state==='received').length,thanks=[...new Set(ps.filter(p=>p.state!=='pending').map(p=>p.org))];
  const when=[l.eventDate?new Date(l.eventDate+'T12:00').toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'}):'',l.time,l.venue].filter(Boolean).map(esc).join(' · ');
  const checks=['Set up tables, signs and sponsor banners','Collect any gifts not marked received yet','Label each basket or prize with the donor’s name','Cash box, change and card reader ready','Thank sponsors out loud: see the list below','Take photos for social media and the sponsors','After the event: mark gifts received in Hometown Match and send thank-yous'];
  w.document.open();w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Day-of sheet · ${esc(l.title)}</title><style>
  @page{margin:.45in}body{font:12px/1.35 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0b1e4a;margin:0}
  .top{display:flex;gap:16px;align-items:flex-start;border-bottom:2px solid #0b1e4a;padding-bottom:10px;margin-bottom:10px}.top .i{flex:1}
  .top img{max-height:70px;max-width:110px;object-fit:contain}h1{font-size:22px;margin:0}h2{font-size:15px;margin:14px 0 6px;border-bottom:1px solid #c9d3e6;padding-bottom:3px}
  h3{font-size:13px;margin:10px 0 4px}.s{color:#5d6b82;font-weight:400;font-size:11px}.org{font-size:13px;color:#5d6b82}
  .sum{display:flex;gap:18px;margin:8px 0 0;font-size:12px}.sum b{font-size:15px}
  table{width:100%;border-collapse:collapse;margin-bottom:4px;page-break-inside:auto}tr{page-break-inside:avoid}th,td{border:1px solid #d5dcea;padding:4px 6px;text-align:left;vertical-align:top}th{background:#eef2f8;font-size:11px}
  .n{text-align:right;white-space:nowrap}.box{width:34px}.received{color:#0a7a3d;font-weight:700}.pending{color:#8a4b00}
  ul.c{list-style:none;padding:0;margin:0;columns:2}ul.c li{margin:0 0 5px;padding-left:20px;position:relative}ul.c li:before{content:'';position:absolute;left:0;top:1px;width:11px;height:11px;border:1.5px solid #0b1e4a;border-radius:2px}
  .thanks{font-size:13px}.notes{border:1px solid #d5dcea;height:70px;border-radius:4px}.foot{margin-top:10px;font-size:10px;color:#5d6b82;text-align:center}
  @media screen{body{max-width:8in;margin:20px auto;padding:0 16px}.pb{position:sticky;top:0;background:#fff;padding:8px 0;text-align:right}.pb{display:flex;gap:10px;align-items:center;justify-content:flex-end}.pb span{color:#5d6b82;font-size:13px;margin-right:auto}.pb button{font:600 14px system-ui;padding:8px 16px;border-radius:8px;border:0;background:#0a5cff;color:#fff;cursor:pointer}}
  @media print{.pb{display:none}}</style></head><body>
  <div class="pb"><span>To save a PDF, pick <b>Save as PDF</b> as the printer.</span><button onclick="print()">Print or save PDF</button></div>
  <div class="top">${l.image_url?`<img src="${esc(l.image_url)}" alt="">`:''}<div class="i"><div class="org">${esc(l.org)}</div><h1>${esc(l.title)}</h1><div>${when}</div>${l.contact?`<div class="s">Contact: ${esc(l.contact)}</div>`:''}
    <div class="sum"><span><b>${ps.length}</b> ${l.kind==='season'?'sponsors':'pledges'}</span><span><b>${rec}</b> received</span>${(l.shifts||[]).length?`<span><b>${rows.signups.filter(x=>x.listing_id===l.id).length}</b> volunteer spots filled</span>`:''}</div></div>${qr?`<div style="text-align:center">${qr}<div class="s">Scan for this page</div></div>`:''}</div>
  <h2>${l.kind==='season'?'Sponsors by level':'Wish list, gifts and sponsors'}</h2>${gifts||'<p class="s">No pledges yet.</p>'}
  ${l.shifts&&l.shifts.length?`<h2>Volunteer jobs</h2><table><tr><th>Job</th><th>When</th><th>Families</th><th class="box">Here</th></tr>${jobs}</table>`:''}
  ${thanks.length?`<h2>Thank-you list (read aloud)</h2><div class="thanks">${thanks.map(esc).join(' · ')}</div>`:''}
  <h2>Day-of checklist</h2><ul class="c">${checks.map(c=>`<li>${esc(c)}</li>`).join('')}</ul>
  <h2>Notes</h2><div class="notes"></div>
  <div class="foot">Printed ${esc(new Date().toLocaleString())} from Hometown Match · hometownmatch.org</div>
</body></html>`);w.document.close();
  // Open the print dialog once images have loaded (or after 3 seconds).
  const imgs=[...w.document.images],t0=Date.now(),go=()=>{if(w.closed)return;if(imgs.every(i=>i.complete)||Date.now()-t0>3000){w.focus();w.print()}else setTimeout(go,150)};setTimeout(go,300)}
document.addEventListener('click',e=>{const t=e.target.closest('[data-dayof]');if(t)daySheet(t.dataset.dayof)});

// ── Find local causes and businesses by town or name ────────────────────────
let dirType='all',dirShow=60,dirLoading=false;
function dirEntries(){const out=[],today=new Date().toISOString().slice(0,10),seen=new Set();
  for(const p of Object.values(ORGP)){const ls=LIST.filter(l=>l.uid===p.owner),up=ls.filter(l=>l.status!=='done'&&(!l.eventDate||l.eventDate>=today)).length;
    seen.add(p.owner+'|'+String(p.name).trim().toLowerCase());
    out.push({type:'org',zip:p.zip||'',name:p.name,town:p.town||ls[0]?.town||'',logo:p.logo_url,href:'#org-'+p.slug,meta:up?`${up} open fundraiser${up===1?'':'s'}`:'Organization page',about:p.about||''})}
  const byOrg={};for(const l of LIST){const k=l.uid+'|'+String(l.org).trim().toLowerCase();if(seen.has(k)||ORGP[l.uid])continue;(byOrg[k]??=[]).push(l)}
  for(const ls of Object.values(byOrg)){ls.sort((a,b)=>b.createdAt-a.createdAt);const l=ls[0],up=ls.filter(x=>x.status!=='done'&&(!x.eventDate||x.eventDate>=today)).length;
    out.push({type:'org',name:l.org,town:l.town,logo:ls.find(x=>x.image_url)?.image_url,href:'#l-'+l.id,meta:up?`${up} open fundraiser${up===1?'':'s'}`:`${ls.length} past fundraiser${ls.length===1?'':'s'}`,about:''})}
  const G=Object.fromEntries(givers().map(g=>[g.uid,g])),D=Object.fromEntries((DIR||[]).map(d=>[d.id,d]));
  for(const uid of new Set([...Object.keys(BPF),...Object.keys(G).filter(Boolean),...(myRole==='organizer'?Object.keys(D):[])])){const bp=BPF[uid]||{},g=G[uid],d=D[uid]||{};
    out.push({type:'biz',zip:bp.zip||'',name:bp.name||d.org||g?.org||'Local business',town:bp.town||d.town||'',logo:bp.logo_url||d.logo_url,href:'#biz-'+uid,cats:d.cats||[],
      trophy:g?.trophy,meta:g?`${g.trophy.name} · ${giftsTxt(g.gifts)} given to ${g.n} cause${g.n===1?'':'s'}`:(d.usual_gift?'Usually gives: '+d.usual_gift:'Local business'),about:bp.about||d.tagline||''})}
  return out}
function renderDir(){const box=$('dirList');if(!box)return;const E=dirEntries();
  const towns=[...new Set(E.map(e=>e.town.trim()).filter(Boolean).map(t=>t.replace(/\b\w/g,c=>c.toUpperCase())))].sort();
  const cur=$('dirTown').value;$('dirTown').innerHTML='<option value="">All towns</option>'+towns.map(t=>`<option${t===cur?' selected':''}>${esc(t)}</option>`).join('');
  $('dirCat').hidden=myRole!=='organizer'||dirType==='org';
  const raw=$('dirQ').value.trim(),zipQ=/^\d{5}$/.test(raw)?raw:'',cat=$('dirCat').hidden?'':$('dirCat').value;
  $('dirMiles').hidden=!zipQ;$('dirTown').hidden=!!zipQ;
  const words=zipQ?[]:raw.toLowerCase().split(/\s+/).filter(Boolean),town=zipQ?'':$('dirTown').value.toLowerCase();
  let center=null,miles=+$('dirMiles').value||10;
  if(zipQ){if(!ZIPS){loadZips();$('dirCount').textContent='Looking up ZIP '+zipQ+'…';box.innerHTML='';$('dirMore').hidden=true;return}
    center=ZIPS.get(zipQ);if(!center){$('dirCount').textContent='';box.innerHTML=`<div class="dempty"><b>We don’t know ZIP ${esc(zipQ)}</b><span>Check the number, or search by town name instead.</span></div>`;$('dirMore').hidden=true;return}
    for(const e of E)e.mi=entryMiles(e,center)}
  const hits=E.filter(e=>(dirType==='all'||e.type===dirType)&&(!town||e.town.trim().toLowerCase()===town)&&(!cat||e.type==='biz'&&e.cats.includes(cat))
      &&(!center||e.mi!=null&&e.mi<=miles)&&words.every(w=>(e.name+' '+e.town+' '+e.zip+' '+e.about).toLowerCase().includes(w)))
    .sort((a,b)=>center?a.mi-b.mi||a.name.localeCompare(b.name):(b.type==='org')-(a.type==='org')||a.name.localeCompare(b.name));
  $('dirCount').textContent=`${hits.length} result${hits.length===1?'':'s'}${center?` within ${miles} miles of ${center.city}, ${center.st} ${zipQ}`:''}`;
  box.innerHTML=hits.slice(0,dirShow).map(e=>`<a class="dircard" href="${esc(e.href)}"><span class="dlogo">${e.logo?`<img src="${esc(e.logo)}" alt="" loading="lazy">`:esc(initials(e.name))}</span><span class="dbody"><span class="dkind k-${e.type}">${e.type==='org'?'Organization':'Business'}</span><b>${esc(e.name)}</b><span class="note">${center&&e.mi!=null?`<b class="mi">${e.mi<1?'<1':Math.round(e.mi)} mi</b> · `:''}${e.town?esc(e.town)+' · ':''}${e.trophy?cup(e.trophy.color,14)+' ':''}${esc(e.meta)}</span></span></a>`).join('')
    ||`<div class="dempty"><b>Nothing found${center?` within ${miles} miles`:town?' in '+esc($('dirTown').value):''}</b><span>${center?'Try a bigger distance.':'Try another town or name, or choose All.'}</span></div>`;
  $('dirMore').hidden=hits.length<=dirShow}
// ZIP codes: zips.txt holds zip|lat*100|lng*100|city|state for every US ZIP (loaded only when someone searches by ZIP).
let ZIPS=null,ZCITY=null,zipLoading=null;
function loadZips(){return zipLoading||(zipLoading=fetch('zips.txt?v=1').then(r=>{if(!r.ok)throw 0;return r.text()}).then(t=>{const m=new Map(),c=new Map();
  for(const line of t.split('\n')){if(!line||line[0]==='#')continue;const [z,la,lo,city,st]=line.split('|'),o={lat:+la/100,lng:+lo/100,city,st};m.set(z,o);const k=city.toLowerCase();(c.get(k)||c.set(k,[]).get(k)).push(o)}
  ZIPS=m;ZCITY=c;renderDir()}).catch(()=>{zipLoading=null;$('dirCount').textContent='Couldn’t load ZIP codes. Check your connection and try again.'}))}
function milesBetween(a,b){const r=Math.PI/180,dl=(b.lat-a.lat)*r,dg=(b.lng-a.lng)*r,h=Math.sin(dl/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dg/2)**2;return 7917.5*Math.asin(Math.min(1,Math.sqrt(h)))}
// Where an entry is: its own ZIP, else its town name (closest place with that name to the search, e.g. Warrington, PA).
function entryMiles(e,center){const z=e.zip&&ZIPS.get(e.zip);if(z)return milesBetween(center,z);
  const t=String(e.town||'').trim().toLowerCase().replace(/\s+(township|twp\.?|borough|boro)$/,'');if(!t)return null;
  const ps=ZCITY.get(t);if(!ps)return null;let best=null;for(const p of ps){const d=milesBetween(center,p);if(best===null||d<best)best=d}return best}
async function dirLoadBiz(){if(myRole!=='organizer'||DIR||dirLoading)return;dirLoading=true;try{DIR=await q(sb.rpc('business_directory'))}catch{DIR=[]}dirLoading=false;renderDir()}
$('dirQ').addEventListener('input',()=>{dirShow=60;renderDir()});$('dirQ').addEventListener('focus',dirLoadBiz);
$('dirTown').onchange=()=>{dirShow=60;dirLoadBiz();renderDir()};$('dirMiles').onchange=()=>{dirShow=60;renderDir()};$('dirCat').onchange=()=>{dirLoadBiz();renderDir()};
$('dirMore').onclick=()=>{dirShow+=60;renderDir()};
document.addEventListener('click',e=>{const t=e.target.closest('[data-dirtype]');if(!t)return;dirType=t.dataset.dirtype;dirShow=60;
  document.querySelectorAll('[data-dirtype]').forEach(b=>b.setAttribute('aria-pressed',String(b===t)));if(dirType!=='org')dirLoadBiz();renderDir()});
{const _rrD=renderRole;renderRole=function(){_rrD();try{renderDir()}catch{}}}

// One switch for signed-in businesses: alerts on or off, using what we already know about them.
function renderQuickAlerts(){const biz=!!me&&myRole==='business',on=!!myPrefs?.alerts;
  document.querySelectorAll('[data-getalerts]').forEach(b=>b.hidden=biz);
  document.querySelectorAll('.qalerts').forEach(el=>{el.hidden=!biz;if(!biz){el.innerHTML='';return}
    el.innerHTML=`<label class="switch"><input type="checkbox" data-qalert${on?' checked':''}><span class="knob" aria-hidden="true"></span><span><b>Email me when a matching fundraiser is posted</b><span class="note">${on?`On · sent to ${esc(myPrefs.email)}${myPrefs.town?' · '+esc(myPrefs.town):' · any town'}`:'Off · uses your account email and company profile, no new sign-up needed'}</span></span></label>
      <button type="button" class="linkbtn" data-prefs="1">${myPrefs?'Change town and what you like to give':'Choose town and what you like to give'}</button>`})}
async function quickAlerts(on,box){const msg=t=>{const n=box.closest('.qalerts')?.querySelector('.note');if(n)n.textContent=t};
  if(!on&&!myPrefs)return;
  try{if(myPrefs){await q(sb.from('business_prefs').update({alerts:on,updated_at:new Date().toISOString()}).eq('owner',me))}
    else{const bp=BPF[me]||{},last=PL.filter(p=>p.uid===me).sort((a,b)=>b.createdAt-a.createdAt)[0]||{},typed=box.closest('.qalerts')?.querySelector('[data-qname]')?.value.trim(),org=typed||bp.name||last.org||myName;
      if(!org){box.checked=false;const q=box.closest('.qalerts');if(q&&!q.querySelector('[data-qname]')){q.insertAdjacentHTML('beforeend',`<div class="qname"><label>Your business name<input data-qname maxlength="80" autocomplete="organization" placeholder="e.g. Main Street Bakery"></label><button type="button" class="btn primary" data-qnamego>Turn on alerts</button></div>`)}q?.querySelector('[data-qname]')?.focus();return}
      await q(sb.from('business_prefs').upsert({owner:me,org,email:myEmail,town:bp.town||'',contact:bp.phone||last.contact||null,website:bp.website||null,tagline:last.tagline||null,
        alerts:true,listed:true,cats:['goods','food','sponsor'],updated_at:new Date().toISOString()},{onConflict:'owner'}))}
    await loadPrefs();status(on?'Alerts are on. We’ll email '+myPrefs.email+' when a matching fundraiser is posted.':'Alerts are off.');render()}
  catch(err){box.checked=!on;msg(/business_prefs/.test(err.message||'')&&/exist|find/i.test(err.message||'')?'Alerts are not switched on for this site yet.':'Couldn’t change alerts: '+friendly(err.message||''))}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-qnamego]');if(!b)return;const q=b.closest('.qalerts'),i=q.querySelector('[data-qname]');if(!i.value.trim()){i.focus();return}const sw=q.querySelector('input[data-qalert]');sw.checked=true;b.disabled=true;quickAlerts(true,sw).finally(()=>{b.disabled=false})});
document.addEventListener('change',e=>{const t=e.target;if(t.matches&&t.matches('input[data-qalert]')){t.disabled=true;quickAlerts(t.checked,t).finally(()=>{t.disabled=false})}});
{const _rrQ=renderRole;renderRole=function(){_rrQ();try{renderQuickAlerts()}catch{}}}

// Show who you are (company, organization or family) instead of your email in the top bar.
function whoName(){if(!me)return '';try{
  if(myRole==='business')return BPF[me]?.name||myPrefs?.org||PL.filter(p=>p.uid===me).sort((a,b)=>b.createdAt-a.createdAt)[0]?.org||myName||'Your business';
  if(myRole==='organizer')return orgNameFor(ACT||me);
  if(myRole==='family'){const j=(joins[me]||[]).find(x=>x.status==='approved')||(joins[me]||[])[0];return j?.family||'Your family'}
  }catch{}return 'My account'}
{const _rrW=renderRole;renderRole=function(){_rrW();const el=$('whoName');if(el)el.textContent=whoName()}}
$('menuBtn').onclick=e=>{e.stopPropagation();const n=document.querySelector('.nav'),o=!n.classList.contains('open');n.classList.toggle('open',o);$('menuBtn').setAttribute('aria-expanded',String(o))};
document.addEventListener('click',e=>{const n=document.querySelector('.nav');if(n.classList.contains('open')&&(!e.target.closest('#navLinks')||e.target.closest('a'))){n.classList.remove('open');$('menuBtn').setAttribute('aria-expanded','false')}});
document.addEventListener('change',e=>{const s=e.target;if(!s.matches||!s.matches('[data-pform] select[name=wish],[data-pform] select[name=cat]'))return;
  const box=s.closest('form').querySelector('.othergift');if(!box)return;box.hidden=s.value!=='__other';if(!box.hidden)box.querySelector('input').focus()});
// ── Thank-you emails ─────────────────────────────────────────────────────────
const thxDraft={};
function thanksNote(l){const org=orgNameFor(l.uid);
  return `Dear {business},\n\nThank you so much for supporting ${l.title}. Gifts from local businesses like yours make this possible, and our whole community is grateful.\n\nWe’re proud to have you as part of ${org}’s success, and we hope to see you at the next one!\n\nWith thanks,\n${org}`}
function thanksPanel(l,ps){const rows=ps.filter(p=>p.uid||MGM[p.id]?.email).sort((a,b)=>(a.state==='received'?0:1)-(b.state==='received'?0:1)),ago=d=>new Date(d).toLocaleDateString();
  if(!rows.length)return '<div class="invpanel"><div class="note2">No pledges yet. Thank-yous can go out once businesses pledge.</div></div>';
  return `<div class="invpanel thxpanel" data-thxfor="${esc(l.id)}"><h4 style="margin:0 0 6px">Thank the businesses that gave</h4>
    <div class="note2" style="margin-bottom:10px">Each business gets this note by email, from ${esc(orgNameFor(l.uid))}, with their gift listed underneath. <b>{business}</b> is replaced with each business’s name, and replies come to you.</div>
    <textarea data-thxmsg rows="9" maxlength="3000" style="width:100%">${esc(thxDraft[l.id]??thanksNote(l))}</textarea>
    <div class="thxlist">${rows.map(p=>{const sent=THX[p.id];return `<label class="chk"><input type="checkbox" value="${esc(p.id)}"${p.state==='received'&&!sent?' checked':''}><span><b>${esc(BPF[p.uid]?.name||p.org)}</b> <span class="note">${p.tierName?esc(p.tierName)+' · ':''}${p.item?esc(p.item)+' · ':''}${+p.amount?money(+p.amount)+' · ':''}${p.state==='received'?'received':'not received yet'}${sent?' · <span class="tag g">Thanked '+esc(ago(sent))+'</span>':''}</span></span></label>`}).join('')}</div>
    <div class="row" style="margin:10px 0 0"><button type="button" class="btn primary" data-thxsend="${esc(l.id)}">Send thank-yous</button><button type="button" class="btn outline" data-thxreset="${esc(l.id)}">Reset note</button><button type="button" class="btn outline" data-mailcsv="${esc(l.id)}">${csvUnlocked(l.id)?'Download mailing list (CSV)':'Mailing list (CSV) · $'+CSV_PRICE.toFixed(2)}</button>${CO[l.id]?'':`<button type="button" class="btn ${CRQ===l.id?'primary':'outline'}" data-cardreq="${esc(l.id)}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg> Have Hometown Match mail our letters · $3.50 each</button>`}<span class="err" data-thxerr></span></div>${csvBox(l)}${cardOrderBox(l)}</div>`}
document.addEventListener('input',e=>{const m=e.target.closest&&e.target.closest('[data-thxmsg]');if(m)thxDraft[m.closest('[data-thxfor]').dataset.thxfor]=m.value});
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.thanks){openThanks=openThanks===t.dataset.thanks?null:t.dataset.thanks;renderDash();return}
  if(t.dataset.thxreset){delete thxDraft[t.dataset.thxreset];renderDash();return}
  if(t.dataset.thxsend){const box=t.closest('[data-thxfor]'),er=box.querySelector('[data-thxerr]'),msg=box.querySelector('[data-thxmsg]').value.trim(),ids=[...box.querySelectorAll('.thxlist input:checked')].map(i=>i.value);
    if(!ids.length){er.textContent='Check at least one business.';return}
    if(msg.length<10){er.textContent='Write a short thank-you note.';return}
    if(!confirm(`Email this thank-you to ${ids.length} business${ids.length>1?'es':''}?`))return;
    t.disabled=true;er.textContent='Sending…';
    const {data,error}=await sb.rpc('send_thank_yous',{p_listing:t.dataset.thxsend,p_message:msg,p_pledges:ids});t.disabled=false;
    if(error){er.textContent=/send_thank_yous/.test(error.message||'')?'Run supabase/thank_yous.sql in Supabase first.':friendly(error.message);return}
    er.textContent='';delete thxDraft[t.dataset.thxsend];openThanks=null;status(`Thank-you sent to ${+data||0} business${+data===1?'':'es'}.`);loadAll();return}
});
document.addEventListener('click',async e=>{const t=e.target.closest('[data-pendrm]');if(!t)return;
  const [kind,id]=t.dataset.pendrm.split('|'),r=PEND.find(x=>x.id===id);
  if(!confirm(`Remove ${kind==='family request'?'the request from':'the invitation for'} ${r?.name||r?.email||'this person'}?${kind==='organizer'?' They won’t be approved automatically if they sign up later.':''}`))return;
  t.disabled=true;const {error}=await sb.rpc('admin_remove_pending',{p_kind:kind,p_id:id});
  if(error){t.disabled=false;status(/admin_remove_pending/.test(error.message||'')?'Run supabase/pending_cleanup.sql in Supabase first.':'Couldn’t remove it: '+friendly(error.message));return}
  PEND=PEND.filter(x=>x.id!==id);OINV=OINV.filter(x=>x.id!==id);renderAdmin();status('Removed.');loadAll()});
document.addEventListener('click',async e=>{const t=e.target.closest('[data-opendrm],[data-opendremind]');if(!t)return;
  const rem=!!t.dataset.opendremind,[kind,id]=(t.dataset.opendrm||t.dataset.opendremind).split('|'),r=ORGPEND.find(x=>x.id===id);
  if(!rem&&!confirm(`Remove the invitation for ${r?.name||r?.email||'this person'}?`))return;
  t.disabled=true;const {data,error}=await sb.rpc(rem?'org_remind_invite':'org_remove_pending',{p_kind:kind,p_id:id});
  if(error){t.disabled=false;status('Couldn’t do that: '+friendly(error.message));return}
  if(rem){if(r){r.reminders=(r.reminders||0)+1;r.last_sent=new Date().toISOString()}renderOrgCard();status(data?'Reminder sent.':'That invitation was already answered or removed.');if(!data)loadAll();return}
  ORGPEND=ORGPEND.filter(x=>x.id!==id);renderOrgCard();status('Removed.');loadAll()});
// ── Admin: Site users list, grouped by account type ──────────────────────────────
const USER_GROUPS=[['organizer','Organizers'],['business','Businesses'],['family','Families / volunteers'],['','No type chosen yet']];
function userRows(list){const d=x=>x?new Date(x).toLocaleDateString():'never';
  return list.map(u=>`<div class="req urow"><div class="umain"><b>${esc(u.name||u.email)}</b>${HID[u.id]?' <span class="tag x" title="'+esc(HID[u.id].reason||'')+'">Hidden</span>':''}${u.is_admin?' <span class="rolechip admin">Admin</span>':''}${u.role==='organizer'&&u.approval&&u.approval!=='approved'?` <span class="tag ${u.approval==='declined'?'x':'amb'}">${u.approval==='declined'?'Declined':'Waiting for approval'}</span>`:''}${u.confirmed===false?' <span class="tag amb">Email not confirmed</span>':''}
    <span class="note">${u.name?esc(u.email)+' · ':''}${u.orgs?esc(u.orgs):'joined '+esc(d(u.signed_up))}</span></div>
    <div class="uact"><button type="button" class="ghost small" data-uman="${esc(u.id)}" aria-expanded="${UMAN===u.id}">${UMAN===u.id||UORG===u.id?'Close':'Manage'}</button></div>
    ${UMAN===u.id||UORG===u.id?`<div class="afull umanage"><div class="note" style="margin-bottom:8px">${u.invite?esc(u.invite)+' · ':''}joined ${esc(d(u.signed_up))} · last sign-in ${esc(d(u.last_sign_in))}</div><div class="uact"><input class="uname" maxlength="80" value="${esc(u.name||'')}" placeholder="Name" aria-label="Name for ${esc(u.email)}" data-uname="${esc(u.id)}"><button type="button" class="ghost small" data-unamego="${esc(u.id)}">Save name</button></div>
      <div class="uact"><select aria-label="Account type for ${esc(u.email)}" data-urole="${esc(u.id)}">${[['organizer','Organizer'],['business','Business'],['family','Family / volunteer']].map(([k,v])=>`<option value="${k}"${u.role===k?' selected':''}>${v}</option>`).join('')}${u.role?'':'<option value="" selected>No type</option>'}</select><button type="button" class="ghost small" data-urolego="${esc(u.id)}" hidden>Save</button><button type="button" class="ghost small" data-uorgs="${esc(u.id)}">${UORG===u.id?'Hide organizations':'Organizations'}</button>${u.id===me?'':modBtns(u.id,'account',u.name||u.email)}</div></div>`:''}</div>${UORG===u.id?uorgPanel(u):''}`).join('')}
function peopleBody(){const q=userQ.trim().toLowerCase(),hit=u=>!q||[u.email,u.name,u.orgs,u.role,u.invite].join(' ').toLowerCase().includes(q);
  if(USERS_ERR)return `<div class="note2" style="color:#b42318">Couldn’t load accounts: ${esc(USERS_ERR)}. Run supabase/admin_users.sql in Supabase.</div>`;
  const g=USER_GROUPS.map(([k,t])=>{const rs=USERS.filter(u=>(u.role||'')===k&&hit(u));if(!rs.length)return '';
    return `<details class="pendgrp"${q||rs.length<=8?' open':''}><summary><b>${esc(t)}</b> <span class="dstat">${rs.length}</span></summary>${userRows(rs)}</details>`}).join('');
  return g||`<div class="note2">${q?'No one matches “'+esc(userQ)+'”.':'No accounts yet.'}</div>`}
function peopleCard(){const k='adm:people',n=r=>USERS.filter(u=>(u.role||'')===r).length;
  return `<div class="drow"><div class="dtop">${collBtn(k)}<div><h3>Site users</h3><div class="dmeta">Every account on Hometown Match, by type. Change someone’s type if they picked the wrong one when signing up.</div></div><span class="dstat">${USERS.length} accounts</span></div>
    <div data-collbody="${k}"${isColl(k)?' hidden':''}><div class="ustats">${[['organizer','organizer','organizers'],['business','business','businesses'],['family','family','families']].map(([r,s,pl])=>`<span class="dstat">${n(r)} ${n(r)===1?s:pl}</span>`).join('')}</div>
    <input type="search" class="usearch" data-usearch placeholder="Search by name, email or organization" value="${esc(userQ)}" aria-label="Search users"><div data-ubody>${peopleBody()}</div></div></div>`}
document.addEventListener('input',e=>{const s=e.target.closest&&e.target.closest('[data-usearch]');if(!s)return;userQ=s.value;const b=document.querySelector('[data-ubody]');if(b)b.innerHTML=peopleBody()});
document.addEventListener('change',e=>{const s=e.target.closest&&e.target.closest('[data-urole]');if(!s)return;const u=USERS.find(x=>x.id===s.dataset.urole);const b=s.parentNode.querySelector('[data-urolego]');if(b)b.hidden=!s.value||s.value===(u?.role||'')});
document.addEventListener('click',async e=>{const t=e.target.closest('[data-urolego]');if(!t)return;const id=t.dataset.urolego,s=document.querySelector(`[data-urole="${CSS.escape(id)}"]`),u=USERS.find(x=>x.id===id),role=s?.value;if(!role)return;
  const label={organizer:'an Organizer (approved to post)',business:'a Business',family:'a Family / volunteer'}[role];
  if(!confirm(`Change ${u?.name||u?.email||'this account'} to ${label}?${u?.role==='organizer'&&role!=='organizer'?' They’ll no longer see their organizer dashboard.':''}`))return;
  t.disabled=true;const {error}=await sb.rpc('admin_set_role',{p_user:id,p_role:role});t.disabled=false;
  if(error){status(/admin_set_role/.test(error.message||'')?'Run supabase/admin_users.sql in Supabase first.':'Couldn’t change it: '+friendly(error.message));return}
  status(`${u?.name||u?.email} is now ${label}. They’ll see it the next time they open the site.`);loadAll()});
document.addEventListener('click',async e=>{const t=e.target.closest('[data-unamego]');if(!t)return;const id=t.dataset.unamego,inp=document.querySelector(`[data-uname="${CSS.escape(id)}"]`),name=(inp?.value||'').trim(),u=USERS.find(x=>x.id===id);
  if(!name){status('Type a name first.');return}if(name===(u?.name||''))return;
  t.disabled=true;const {error}=await sb.rpc('admin_set_user_name',{p_user:id,p_name:name});t.disabled=false;
  if(error){status(/admin_set_user_name/.test(error.message||'')?'Run supabase/admin_users.sql in Supabase first.':'Couldn’t change it: '+friendly(error.message));return}
  status('Name changed to '+name+'.');loadAll()});
// ── Admin: hide (restorable) or permanently remove an account or an organization ──
let HID={};
function modBtns(id,kind,name){return (HID[id]?`<button type="button" class="ghost small" data-modunhide="${esc(id)}">Restore</button>`:`<button type="button" class="ghost small" data-modhide="${esc(id)}" data-modkind="${kind}" data-modname="${esc(name||'')}">Hide</button>`)
  +`<button type="button" class="ghost small danger" data-modrm="${esc(id)}" data-modkind="${kind}" data-modname="${esc(name||'')}">Remove</button>`}
function adminOrgList(){const m=new Map();for(const o of Object.values(ORGP))m.set(o.owner,o.name);
  for(const l of LIST)if(l.kind!=='offer'&&l.uid&&!m.get(l.uid))m.set(l.uid,LIST.filter(x=>x.uid===l.uid).sort((a,b)=>b.createdAt-a.createdAt)[0]?.org||'');
  return [...m].map(([id,name])=>({id,name:name||'(no name)',n:LIST.filter(l=>l.uid===id&&l.kind!=='offer').length})).sort((a,b)=>a.name.localeCompare(b.name))}
function orgsCard(){const k='adm:orgsall',os=adminOrgList(),hid=os.filter(o=>HID[o.id]).length;
  return `<div class="drow"><div class="dtop">${collBtn(k)}<div><h3>Organizations</h3><div class="dmeta"><b>Hide</b> takes an organization and its fundraisers off the site until you restore it. <b>Remove</b> deletes its page, fundraisers, team and families for good (the chair’s account stays).</div></div><span class="dstat">${os.length}</span>${hid?`<span class="dstat" style="background:#fde2e1;color:#b42318">${hid} hidden</span>`:''}</div>
    <div data-collbody="${k}"${isColl(k)?' hidden':''}><form id="qoForm" class="qoform" novalidate><input name="name" maxlength="80" placeholder="New organization name" aria-label="New organization name" required><input name="email" type="email" maxlength="120" placeholder="Chair's email (optional)" aria-label="Chair's email, optional"><button type="submit" class="btn primary small">Add</button></form><div class="note" id="qoMsg" role="status" style="min-height:1.2em">Leave the email blank to run it from your own account, or add the chair's email to put it in their account (they're emailed or invited).</div>${os.map(o=>`<div class="req urow"><div class="umain"><b>${esc(o.name)}</b>${HID[o.id]?' <span class="tag x">Hidden</span>':''}<span class="note">${o.n} fundraiser${o.n===1?'':'s'}${HID[o.id]?.reason?' · hidden: '+esc(HID[o.id].reason):''}</span></div><div class="uact">${modBtns(o.id,'organization',o.name)}</div></div>`).join('')||'<div class="note2">No organizations yet.</div>'}</div></div>`}
document.addEventListener('click',async e=>{const t=e.target.closest('[data-modhide],[data-modunhide],[data-modrm]');if(!t)return;
  const id=t.dataset.modhide||t.dataset.modunhide||t.dataset.modrm,kind=t.dataset.modkind,name=t.dataset.modname||'this '+kind;
  const fail=err=>status(/admin_(hide|unhide|remove)/.test(err.message||'')?'Run supabase/admin_moderation.sql in Supabase first.':'Couldn’t do that: '+err.message);
  if(t.dataset.modunhide){t.disabled=true;const {error}=await sb.rpc('admin_unhide',{p_id:id});t.disabled=false;if(error)return fail(error);
    delete HID[id];renderAdmin();setTimeout(()=>status('Restored. It’s back on the site.'),0);loadAll();return}
  if(t.dataset.modhide){const why=prompt(`Hide ${name}?\n\n${kind==='account'?'Their profile, fundraisers and offers disappear from the site and they can’t post, pledge or sign up.':'Its page and fundraisers disappear from the site.'} Nothing is deleted. You can restore it any time.\n\nReason (optional, only admins see it):`,'');
    if(why===null)return;t.disabled=true;const {error}=await sb.rpc('admin_hide',{p_id:id,p_kind:kind,p_name:name,p_reason:why});t.disabled=false;if(error)return fail(error);
    HID[id]={id,kind,name,reason:why};renderAdmin();setTimeout(()=>status(`${name} is hidden. Use Restore to bring it back.`),0);loadAll();return}
  const typed=prompt(`Permanently remove ${name}?\n\n${kind==='account'?'This deletes the account and everything it owns: its profile, fundraisers, organizations it created, pledges, sign-ups and invitations.':'This deletes the organization’s page, fundraisers, team and families. The chair’s account stays.'} It can’t be undone.\n\nType the name to confirm:\n${name}`,'');
  if(typed===null)return;if(typed.trim().toLowerCase()!==name.trim().toLowerCase()){status('The name didn’t match, so nothing was removed.');return}
  t.disabled=true;const {error}=await sb.rpc(kind==='account'?'admin_remove_account':'admin_remove_org',kind==='account'?{p_user:id}:{p_owner:id});t.disabled=false;if(error)return fail(error);
  USERS=USERS.filter(u=>u.id!==id);delete HID[id];renderAdmin();setTimeout(()=>status(`${name} was removed.`),0);loadAll()});
// ── Gifts given offline (entered by the organizer) ──
function giftPickList(){const m=new Map();for(const d of DIR||[])m.set(d.id,{id:d.id,name:BPF[d.id]?.name||d.org,town:BPF[d.id]?.town||d.town||''});
  for(const g of givers())if(g.uid&&!m.has(g.uid))m.set(g.uid,{id:g.uid,name:BPF[g.uid]?.name||g.org,town:BPF[g.uid]?.town||''});
  return [...m.values()].filter(b=>b.name).sort((a,b)=>a.name.localeCompare(b.name))}
function giftPickOpts(){const L=giftPickList();return `<option value="">${DIR===null?'Loading businesses…':L.length?'New business, or not on the site yet (type it below)':'No businesses on the site yet (type it below)'}</option>${L.map(b=>`<option value="${esc(b.id)}">${esc(b.name)}${b.town?' · '+esc(b.town):''}</option>`).join('')}`}
function giftPanel(l){const wl=Array.isArray(l.items)&&l.items.length?l.items:null,season=l.kind==='season',cs=catsOf(l);
  const pick=season&&(l.tiers||[]).length?`<label>Sponsor level<select data-gtier>${l.tiers.map(t=>`<option value="${esc(t.id)}" data-price="${+t.price||0}">${esc(t.name)} (${money(+t.price||0)})</option>`).join('')}<option value="__other">Something else</option></select></label>`
    :wl?`<label>What they gave *<select data-gwish>${wl.map(it=>`<option value="${esc(it.id)}">${esc(it.name)}</option>`).join('')}<option value="__raffle">Raffle prize</option><option value="__other">Other</option></select></label><label>How many<input data-gqty type="number" min="1" max="500" value="1"></label>`
    :`<label>What they gave *<select data-gcat>${cs.map(k=>`<option value="${k}">${esc(CN[k]||k)}</option>`).join('')}<option value="__raffle">Raffle prize</option><option value="__other">Other</option></select></label>`;
  const showOther=!(season&&(l.tiers||[]).length)&&!wl&&!cs.length;
  return `<div class="invpanel" data-giftfor="${esc(l.id)}"><h4 style="margin:0 0 4px">Add a gift given offline</h4>
    <div class="note2" style="margin-bottom:8px">For sponsors who gave in person, by check or cash, or dropped something off. It counts toward this fundraiser and the wish list just like an online pledge, and the business shows on the thank-you wall. Add their email to invite them to join: when they sign up with it, the gift moves to their account and counts toward their trophy.</div>
    <label class="full">Pick a business already on Hometown Match<select data-gpick>${giftPickOpts()}</select></label>
    <div class="grid2"><label>Business name *<input data-gname maxlength="80" placeholder="e.g. Main Street Bakery"></label><label>Their email (to invite them)<input data-gemail type="email" maxlength="120" placeholder="owner@business.com"></label>
    <div class="full gmatch" data-gmatch hidden></div>
    ${pick}<label class="othergift" data-gotherwrap${showOther?'':' hidden'}>${showOther?'What they gave *':'What is it? *'}<input data-gother maxlength="120" placeholder="e.g. Gift basket, $200 check, pizza for volunteers"></label>
    <label>Value ($, optional, only organizers see it)<input data-gamt type="number" min="0" step="1" inputmode="decimal" placeholder="0"></label></div>
    <details class="gaddr" data-gaddrwrap><summary>Their mailing address (optional, for a thank-you card)</summary>${addrFields(null,{optional:true})}</details>
    <label class="chk"><input type="checkbox" data-grec checked>Already received (shows on the thank-you wall now)</label>
    <label class="chk" data-ginvwrap><input type="checkbox" data-ginv checked>Email them an invitation to join Hometown Match</label>
    <div class="row" style="margin:8px 0 0"><button type="button" class="btn primary" data-giftsave="${esc(l.id)}">Add gift</button><span class="err" data-gerr></span></div></div>`}
document.addEventListener('change',e=>{const s=e.target.closest&&e.target.closest('[data-gwish],[data-gcat],[data-gtier]');if(!s)return;const p=s.closest('[data-giftfor]');
  p.querySelector('[data-gotherwrap]').hidden=!['__other','__raffle'].includes(s.value);
  if(s.matches('[data-gtier]')){const o=s.selectedOptions[0],a=p.querySelector('[data-gamt]');if(o&&o.dataset.price&&!a.dataset.touched)a.value=o.dataset.price}});
document.addEventListener('input',e=>{if(e.target.matches&&e.target.matches('[data-gamt]'))e.target.dataset.touched='1'});
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.giftopen){const wh=t.dataset.giftwhere||'dash';openGift=openGift===t.dataset.giftopen&&giftWhere===wh?null:t.dataset.giftopen;giftWhere=wh;wh==='page'?render():renderDash();
    if(openGift){const p=document.querySelector(`[data-giftfor="${CSS.escape(openGift)}"]`);const s=p?.querySelector('[data-gtier]');if(s)s.dispatchEvent(new Event('change',{bubbles:true}));p?.querySelector('[data-gname]')?.focus();
      if(DIR===null){try{DIR=await q(sb.rpc('business_directory'))}catch{DIR=[]}const pk=document.querySelector(`[data-giftfor="${CSS.escape(openGift)}"] [data-gpick]`);if(pk&&!pk.value)pk.innerHTML=giftPickOpts()}}return}
  if(t.dataset.giftsave){const p=t.closest('[data-giftfor]'),er=p.querySelector('[data-gerr]'),l=LIST.find(x=>x.id===t.dataset.giftsave);if(!l)return;
    const v=k=>p.querySelector(k)?.value?.trim()||'',name=v('[data-gname]'),email=v('[data-gemail]'),other=v('[data-gother]'),amt=Math.max(0,+v('[data-gamt]')||0);
    const a={p_listing:l.id,p_business:name,p_gift:null,p_amount:amt,p_email:email||null,p_received:p.querySelector('[data-grec]').checked,p_invite:p.querySelector('[data-ginv]').checked,p_cat:null,p_item_id:null,p_qty:1,p_tier_id:null,p_tier_name:null,p_business_id:p.dataset.gbiz||null};
    if(!name){er.textContent='Add the business name.';return}
    if(email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){er.textContent='Check the email address.';return}
    const w=v('[data-gwish]'),c=v('[data-gcat]'),tr=v('[data-gtier]'),oth=!p.querySelector('[data-gotherwrap]').hidden;
    if(oth){if(!other){er.textContent='Say what they gave.';p.querySelector('[data-gother]').focus();return}Object.assign(a,{p_gift:other,p_cat:(w==='__raffle'||c==='__raffle')?'raffle':l.cat&&CN[l.cat]?l.cat:'goods',p_qty:Math.min(500,Math.max(1,+v('[data-gqty]')||1))})}
    else if(w){const it=l.items.find(i=>i.id===w);if(it)Object.assign(a,{p_gift:it.name,p_item_id:it.id,p_cat:it.cat,p_qty:Math.min(500,Math.max(1,+v('[data-gqty]')||1))})}
    else if(tr){const tt=l.tiers.find(x=>x.id===tr);if(tt)Object.assign(a,{p_tier_id:tt.id,p_tier_name:tt.name,p_cat:'sponsor'})}
    else if(c){Object.assign(a,{p_gift:CN[c]||c,p_cat:c})}
    let gaddr=null;if(!a.p_business_id){const r=readAddr(p.querySelector('[data-gaddrwrap] [data-addrf]'));if(r.err){er.textContent='Mailing address: '+r.err;p.querySelector('[data-gaddrwrap]').open=true;return}gaddr=r.val}
    t.disabled=true;er.textContent='Saving…';
    const {data:newPid,error}=await sb.rpc('add_manual_gift',a);t.disabled=false;
    if(!error&&gaddr&&newPid){await sb.rpc('set_manual_gift_address',{p_pledge:newPid,p_line1:gaddr.line1,p_line2:gaddr.line2,p_city:gaddr.city,p_state:gaddr.state,p_zip:gaddr.zip})}
    if(error){er.textContent=/add_manual_gift/.test(error.message||'')?'Run supabase/manual_gifts.sql in Supabase first.':friendly(error.message);return}
    openGift=null;status(a.p_business_id?`Gift added to ${name}’s account${a.p_received?' and the thank-you wall':''}.`:`${name} added${a.p_received?' to the thank-you wall':''}${email&&a.p_invite?'. If that email is already on Hometown Match the gift goes to that business; otherwise they’re invited to join':''}.`);loadAll();return}
  if(t.dataset.giftinvite){t.disabled=true;const {error}=await sb.rpc('invite_manual_gift',{p_pledge:t.dataset.giftinvite});t.disabled=false;
    if(error){alert(error.message);return}status('Invitation emailed.');loadAll();return}
  if(t.dataset.giftemail){const em=(prompt('Their email address (we’ll email them an invitation to join):')||'').trim();if(!em)return;
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){alert('That email doesn’t look right.');return}
    const {error}=await sb.rpc('set_manual_gift_email',{p_pledge:t.dataset.giftemail,p_email:em,p_invite:true});
    if(error){alert(error.message);return}status('Invitation emailed to '+em+'.');loadAll();return}
  if(t.dataset.giftrm){if(t.dataset.sure!=='1'){t.dataset.sure='1';t.textContent='Tap again to remove';return}
    const {error}=await sb.from('pledges').delete().eq('id',t.dataset.giftrm);if(error){alert(error.message);return}loadAll();return}
});

// Picking a business from the list fills the name and adds the gift to their account.
document.addEventListener('change',e=>{const s=e.target;if(!s.matches||!s.matches('[data-gpick]'))return;const p=s.closest('[data-giftfor]'),b=giftPickList().find(x=>x.id===s.value);
  const nm=p.querySelector('[data-gname]'),em=p.querySelector('[data-gemail]'),box=p.querySelector('[data-gmatch]');
  if(b){p.querySelector('[data-gaddrwrap]').hidden=true;p.dataset.gbiz=b.id;nm.value=b.name;nm.readOnly=true;em.value='';em.closest('label').hidden=true;box.hidden=false;
    box.innerHTML=`<b>✓ The gift will go to ${esc(b.name)}’s account</b><span class="note2">It counts toward their trophy and shows under their business. They’re already on Hometown Match, so no invite is needed.</span>`;p.querySelector('[data-ginvwrap]').hidden=true}
  else{p.querySelector('[data-gaddrwrap]').hidden=false;delete p.dataset.gbiz;nm.value='';nm.readOnly=false;em.closest('label').hidden=false;box.hidden=true;box.innerHTML='';p.querySelector('[data-ginvwrap]').hidden=false;nm.focus()}});

// ── Matching an offline gift to a business already on the site ──
let gmTimer=null;const LINKM={};
function gmatchHtml(rows,sel){if(!rows.length)return '';
  return `<b>Already on Hometown Match?</b><span class="note2">Add the gift to their account so they don’t show up twice.</span>${rows.map(r=>`<label class="chk"><input type="radio" name="gbiz" value="${esc(r.id)}"${sel===r.id?' checked':''}><span><b>${esc(r.name)}</b>${r.town?' · '+esc(r.town):''}${r.how==='email'?' <span class="tag g">same email</span>':''}</span></label>`).join('')}<label class="chk"><input type="radio" name="gbiz" value=""${sel?'':' checked'}><span>No, it’s a different business</span></label>`}
document.addEventListener('input',e=>{const i=e.target.closest&&e.target.closest('[data-gname],[data-gemail]');if(!i)return;const p=i.closest('[data-giftfor]');
  clearTimeout(gmTimer);gmTimer=setTimeout(async()=>{const name=p.querySelector('[data-gname]').value.trim(),email=p.querySelector('[data-gemail]').value.trim(),box=p.querySelector('[data-gmatch]');
    if(name.length<3&&!/@/.test(email)){box.hidden=true;delete p.dataset.gbiz;p.querySelector('[data-ginvwrap]').hidden=false;return}
    const {data}=await sb.rpc('business_matches',{p_name:name,p_email:/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)?email:null});const rows=data||[];
    const em=rows.find(r=>r.how==='email');if(em)p.dataset.gbiz=em.id;else if(!rows.some(r=>r.id===p.dataset.gbiz))delete p.dataset.gbiz;
    box.innerHTML=gmatchHtml(rows,p.dataset.gbiz);box.hidden=!rows.length;p.querySelector('[data-ginvwrap]').hidden=!!p.dataset.gbiz},350)});
document.addEventListener('change',e=>{const r=e.target;if(!r.matches||!r.matches('[data-gmatch] input[name=gbiz]'))return;const p=r.closest('[data-giftfor]');
  if(r.value)p.dataset.gbiz=r.value;else delete p.dataset.gbiz;p.querySelector('[data-ginvwrap]').hidden=!!r.value});
function linkBox(p){const m=LINKM[p.id];if(!m)return '';
  return `<div class="gmatch" style="flex-basis:100%">${m.length?`<b>Which business is this?</b>${m.map(r=>`<button type="button" class="ghost small" data-giftlinkto="${esc(p.id)}|${esc(r.id)}">${esc(r.name)}${r.town?' · '+esc(r.town):''}</button>`).join('')}`:'<span class="note2">No business on the site looks like this one yet. When they join with the email you add, the gift moves to them.</span>'}</div>`}
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.giftlink){const id=t.dataset.giftlink,p=PL.find(x=>x.id===id);if(!p)return;if(LINKM[id]){delete LINKM[id];render();return}
    t.disabled=true;const {data,error}=await sb.rpc('business_matches',{p_name:p.org,p_email:MGM[id]?.email||null});t.disabled=false;
    if(error){alert(/business_matches/.test(error.message||'')?'Run supabase/manual_gifts.sql in Supabase again first.':friendly(error.message));return}
    LINKM[id]=data||[];render();return}
  if(t.dataset.giftlinkto){const [pid,uid]=t.dataset.giftlinkto.split('|'),r=(LINKM[pid]||[]).find(x=>x.id===uid);
    if(!confirm(`Move this gift to ${r?.name||'this business'}’s account? It will count toward their trophy.`))return;
    const {error}=await sb.rpc('link_manual_gift',{p_pledge:pid,p_business:uid});if(error){alert(error.message);return}
    delete LINKM[pid];status(`Gift moved to ${r?.name||'the business'}.`);loadAll();return}
});

// ── Mailing addresses (private; for physical thank-you cards) ──
let MAIL={},MAIL_OK=false,mailEdit=null;const ADDRP=new Set();
const STATES='AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
const addrLine=a=>a&&a.line1?[a.attn,a.line1,a.line2,`${a.city}, ${a.state} ${a.zip}`].filter(Boolean).join(', '):'';
function addrFields(a,opt={}){a=a||{};const r=opt.optional?'':' *';
  return `<div class="grid2 addrf" data-addrf${opt.optional?' data-optional="1"':''}>${opt.attn?`<label class="full">Name on the envelope (optional)<input data-aattn maxlength="100" value="${esc(a.attn||'')}" placeholder="e.g. Attn: PTA Treasurer"></label>`:''}
    <label class="full">Street address${r}<input data-a1 maxlength="100" autocomplete="address-line1" value="${esc(a.line1||'')}" placeholder="e.g. 123 Main Street or PO Box 45"></label>
    <label class="full">Apt, suite or unit (optional)<input data-a2 maxlength="100" autocomplete="address-line2" value="${esc(a.line2||'')}"></label>
    <label>Town or city${r}<input data-acity maxlength="60" autocomplete="address-level2" value="${esc(a.city||'')}"></label>
    <div class="addrsz"><label>State${r}<select data-ast autocomplete="address-level1">${STATES.map(s=>`<option${(a.state||'PA')===s?' selected':''}>${s}</option>`).join('')}</select></label><label>ZIP code${r}<input data-azip maxlength="10" inputmode="numeric" autocomplete="postal-code" value="${esc(a.zip||'')}"></label></div></div>`}
function readAddr(box){const v=k=>box.querySelector(k)?.value?.trim()||'',o={attn:v('[data-aattn]')||null,line1:v('[data-a1]'),line2:v('[data-a2]')||null,city:v('[data-acity]'),state:v('[data-ast]').toUpperCase(),zip:v('[data-azip]')};
  if(box.dataset.optional&&!o.line1&&!o.city&&!o.zip)return {val:null};
  if(!o.line1||!o.city)return {err:'Add the street address and town.'};
  if(!/^[A-Z]{2}$/.test(o.state))return {err:'Pick the state.'};
  if(!/^\d{5}(-\d{4})?$/.test(o.zip))return {err:'Check the ZIP code (5 digits).'};
  return {val:o}}
function mailCard(owner,kind){if(!MAIL_OK||!owner)return '';const a=MAIL[owner],ed=mailEdit===owner||!a;
  if(!ed)return `<div class="mailcard"><span><b>Mailing address</b><span class="note2">${esc(addrLine(a))}</span></span><button type="button" class="btn outline small" data-mailedit="${esc(owner)}">Edit</button></div>`;
  const intro=kind==='org'?'Required. It’s the return address on thank-you cards and where Hometown Match can mail you. Only your organizing team sees it.':'Required to pledge. Organizations you give to use it to mail you a thank-you card. It isn’t shown on your public profile.';
  return `<div class="mailcard edit${a?'':' need'}" data-mailfor="${esc(owner)}"><b>${a?'Edit mailing address':kind==='org'?'Add your organization’s mailing address':'Add your business mailing address'}</b><span class="note2">${intro}</span>${addrFields(a,{attn:true})}
    <div class="row" style="margin:6px 0 0"><button type="button" class="btn primary" data-mailsave="${esc(owner)}">Save address</button>${a?'<button type="button" class="btn outline" data-mailcancel="1">Cancel</button>':''}<span class="err" data-mailerr></span></div></div>`}
async function saveMail(owner,val){delete ADRAFT['mailfor:'+owner];const row={owner,...val,updated_at:new Date().toISOString()};await q(sb.from('mailing_addresses').upsert(row,{onConflict:'owner'}));MAIL[owner]=row}
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.mailedit){mailEdit=t.dataset.mailedit;render();return}
  if(t.dataset.mailcancel){mailEdit=null;render();return}
  if(t.dataset.mailsave){const box=t.closest('[data-mailfor]'),er=box.querySelector('[data-mailerr]'),r=readAddr(box.querySelector('[data-addrf]'));if(r.err){er.textContent=r.err;return}
    t.disabled=true;er.textContent='Saving…';try{await saveMail(t.dataset.mailsave,r.val);mailEdit=null;document.activeElement?.blur?.();render();status('Mailing address saved.')}catch(err){t.disabled=false;er.textContent='Could not save: '+friendly(err.message||'')}return}
  if(t.dataset.giftaddr){const id=t.dataset.giftaddr;ADDRP.has(id)?ADDRP.delete(id):ADDRP.add(id);render();return}
  if(t.dataset.giftaddrsave){const id=t.dataset.giftaddrsave,box=t.closest('[data-gaddrfor]'),er=box.querySelector('.err'),r=readAddr(box.querySelector('[data-addrf]'));if(r.err){er.textContent=r.err;return}
    const v=r.val||{};const {error}=await sb.rpc('set_manual_gift_address',{p_pledge:id,p_line1:v.line1||null,p_line2:v.line2||null,p_city:v.city||null,p_state:v.state||null,p_zip:v.zip||null});
    if(error){er.textContent=/set_manual_gift_address/.test(error.message||'')?'Run supabase/mailing.sql in Supabase first.':friendly(error.message);return}
    ADDRP.delete(id);status('Mailing address saved.');loadAll();return}
  if(t.dataset.mailcsv&&!csvUnlocked(t.dataset.mailcsv)){CSVOPEN=CSVOPEN===t.dataset.mailcsv?null:t.dataset.mailcsv;renderDash();return}
  if(t.dataset.mailcsv){const l=LIST.find(x=>x.id===t.dataset.mailcsv);t.disabled=true;const {data,error}=await sb.rpc('thank_you_mailing_list',{p_listing:t.dataset.mailcsv});t.disabled=false;
    if(error){status(/thank_you_mailing_list/.test(error.message||'')?'Run supabase/mailing.sql in Supabase first.':'Could not make the list: '+friendly(error.message));return}
    const rows=data||[],cell=v=>{v=v==null?'':String(v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
    const head=['Business','Attention','Address 1','Address 2','City','State','ZIP','Gift','Received','From','From address 1','From address 2','From city','From state','From ZIP'];
    const csv=[head,...rows.map(r=>[r.business,r.attn,r.line1,r.line2,r.city,r.state,r.zip,r.gift,r.received?'yes':'no',r.from_org,r.from_line1,r.from_line2,r.from_city,r.from_state,r.from_zip])].map(x=>x.map(cell).join(',')).join('\r\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+csv],{type:'text/csv'}));a.download='thank-you-mailing-list-'+slugify(l?.title||'fundraiser')+'.csv';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);
    const miss=rows.filter(r=>!(r.line1||r.has_address)).length;status(`Mailing list downloaded: ${rows.length} business${rows.length===1?'':'es'}${miss?`, ${miss} still missing a mailing address`:''}.`);return}
});

// ── Mailed thank-you cards (paid service, fulfilled by Hometown Match) ─────────
let CO={},CRQ=null;const crqDraft={},crqInfo={};
const CARD_PRICE={letter:3.5,postcard:2.5,folded:3.5,min:25},CARD_NAME={letter:'Thank-you letters',postcard:'Thank-you postcards',folded:'Folded cards in envelopes'};
const CO_STATE={requested:'Waiting for payment.',invoiced:'Waiting for payment.',paid:'Paid. Your cards are being printed.',mailed:'Mailed!'};
const cardTotal=(n,st)=>Math.max(n*CARD_PRICE[st],CARD_PRICE.min);
function cardOrderBox(l){const o=CO[l.id];
  if(o)return `<div class="crq done"><b><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg> Thank-you cards: ${esc(CARD_NAME[o.style]||'Cards')}, ${o.cards} card${o.cards===1?'':'s'}, ${money(+o.total)}</b><div class="note2">${esc(CO_STATE[o.status]||o.status)}${o.status==='requested'||o.status==='invoiced'?` <button type="button" class="btn primary" data-sqpay="letters" data-sqfor="${esc(l.id)}">Pay ${money(+o.total)} with Square</button>`:''} Questions? <a href="mailto:hello@hometownmatch.org?subject=Thank-you%20cards">hello@hometownmatch.org</a></div></div>`;
  if(CRQ!==l.id)return '';const inf=crqInfo[l.id],d=crqDraft[l.id]||{};const st='letter';
  if(!inf)return '<div class="crq"><div class="note2">Counting businesses with a mailing address…</div></div>';
  if(inf.err)return `<div class="crq"><div class="err">${esc(inf.err)}</div></div>`;
  return `<div class="crq" data-crqfor="${esc(l.id)}"><h4 style="margin:0 0 4px">Have Hometown Match mail your thank-you letters</h4>
    <div class="note2" style="margin-bottom:10px">We print your message as a personal letter to each business, naming exactly what it gave, and mail it in an envelope with your organization’s return address. <a href="/thank-you-cards/" target="_blank">How it works</a></div>
    <div class="note2"><b>Thank-you letters: $${CARD_PRICE.letter.toFixed(2)} each</b>, printing, envelope and postage included.</div>
    <label style="display:block;margin-top:10px"><b style="font-size:14px">Your message</b> <span class="note">{business} and {gift} are filled in for each business</span>
    <textarea data-crqmsg rows="7" maxlength="3000" style="width:100%">${esc(d.msg??thxDraft[l.id]??thanksNote(l))}</textarea></label>
    <div class="crqsum" data-crqsum>${crqSum(inf,st)}</div>
    <div class="row" style="margin:10px 0 0"><button type="button" class="btn primary" data-crqsend="${esc(l.id)}">Send my order</button><button type="button" class="btn outline" data-cardreq="${esc(l.id)}">Cancel</button><span class="err" data-crqerr></span></div>
    <div class="note" style="margin-top:6px">Next you’ll pay securely with Square (card, Apple Pay or Google Pay). We mail the letters once it’s paid.</div></div>`}
function crqSum(inf,st){const t=cardTotal(inf.n,st);return `<b>${inf.n} letter${inf.n===1?'':'s'}</b> × $${CARD_PRICE[st].toFixed(2)} = <b>$${t.toFixed(2)}</b>${inf.n*CARD_PRICE[st]<CARD_PRICE.min?` <span class="note">($${CARD_PRICE.min} minimum order)</span>`:''}${inf.miss?`<div class="note">${inf.miss} business${inf.miss===1?' has':'es have'} no mailing address yet and won’t get a letter. Add addresses first if you can.</div>`:''}`}
document.addEventListener('change',e=>{const r=e.target;if(!r.matches||!r.matches('[data-crqfor] input[type=radio]'))return;const box=r.closest('[data-crqfor]'),id=box.dataset.crqfor;(crqDraft[id]=crqDraft[id]||{}).style=r.value;box.querySelector('[data-crqsum]').innerHTML=crqSum(crqInfo[id],r.value)});
document.addEventListener('input',e=>{const m=e.target.closest&&e.target.closest('[data-crqmsg]');if(m)(crqDraft[m.closest('[data-crqfor]').dataset.crqfor]=crqDraft[m.closest('[data-crqfor]').dataset.crqfor]||{}).msg=m.value});
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.cardreq){const id=t.dataset.cardreq;if(CRQ===id){CRQ=null;renderDash();return}CRQ=id;delete crqInfo[id];renderDash();
    const {data,error}=await sb.rpc('thank_you_mailing_list',{p_listing:id});
    crqInfo[id]=error?{err:/thank_you_mailing_list/.test(error.message||'')?'Run supabase/mailing.sql in Supabase first.':friendly(error.message)}:{n:(data||[]).filter(r=>r.line1||r.has_address).length,miss:(data||[]).filter(r=>!(r.line1||r.has_address)).length};
    if(!error&&!crqInfo[id].n)crqInfo[id]={err:'None of the businesses that gave have a mailing address yet. Add addresses to your offline gifts, or ask businesses to add theirs, then try again.'};
    renderDash();return}
  if(t.dataset.crqsend){const id=t.dataset.crqsend,box=t.closest('[data-crqfor]'),er=box.querySelector('[data-crqerr]'),msg=box.querySelector('[data-crqmsg]').value.trim(),st='letter',inf=crqInfo[id];
    if(msg.length<10){er.textContent='Write a short thank-you message.';return}
    if(!confirm(`Order ${inf.n} letter${inf.n===1?'':'s'} for $${cardTotal(inf.n,st).toFixed(2)}? You’ll pay securely with Square next.`))return;
    t.disabled=true;er.textContent='Sending…';const {error}=await sb.rpc('request_mailed_cards',{p_listing:id,p_style:st,p_message:msg});
    if(error){t.disabled=false;er.textContent=/request_mailed_cards/.test(error.message||'')?'Run supabase/card_orders.sql in Supabase first.':friendly(error.message);return}
    CRQ=null;delete crqDraft[id];document.activeElement?.blur?.();await loadAll();status('Letter order saved. Taking you to Square to pay…');sqPay('letters',id);return}
});

// Keep what people type in address forms when the page redraws (e.g. after switching apps), until it's saved or closed.
const ADRAFT={},ADF=['data-aattn','data-a1','data-a2','data-acity','data-ast','data-azip'];
function addrKey(box){const c=box.closest('[data-mailfor],[data-gaddrfor],[data-giftfor],[data-pform]');if(!c)return null;
  for(const k of ['mailfor','gaddrfor','giftfor','pform'])if(c.dataset[k]!==undefined)return k+':'+c.dataset[k];return null}
function saveAddrDraft(e){const box=e.target.closest&&e.target.closest('[data-addrf]');if(!box)return;const k=addrKey(box);if(!k)return;
  const d={};for(const f of ADF){const el=box.querySelector('['+f+']');if(el)d[f]=el.value}ADRAFT[k]=d}
document.addEventListener('input',saveAddrDraft);document.addEventListener('change',saveAddrDraft);
function restoreAddrDrafts(){const seen=new Set();
  document.querySelectorAll('[data-addrf]').forEach(box=>{const k=addrKey(box);if(!k)return;seen.add(k);const d=ADRAFT[k];if(!d)return;
    for(const f of ADF){const el=box.querySelector('['+f+']');if(el&&d[f]!==undefined&&el!==document.activeElement)el.value=d[f]}
    if(Object.entries(d).some(([f,v])=>v&&f!=='data-ast')){const w=box.closest('details');if(w)w.open=true}});
  for(const k of Object.keys(ADRAFT))if(!seen.has(k))delete ADRAFT[k]}
{const _r=render;render=function(){_r.apply(this,arguments);try{restoreAddrDrafts()}catch{}}}
{const _d=renderDash;renderDash=function(){_d.apply(this,arguments);try{restoreAddrDrafts()}catch{}}}

// ── Businesses: how far they'll give (ZIP + 10–100 miles), used for alerts and the fundraiser filter ──
let nearSet=false,OZIP=null;
function nearZip(){return myRole==='business'&&(myPrefs?.zip||BPF[me]?.zip)||''}
function nearCenter(){const z=nearZip();if(!z||!$('near').value)return null;
  if(!OZIP){OZIP={};sb.rpc('org_zips').then(({data})=>{OZIP=Object.fromEntries((data||[]).filter(r=>r.zip).map(r=>[r.owner,r.zip]));render()})}if(!ZIPS){loadZips().then(()=>render());return null}return ZIPS.get(z)||null}
function nearInit(){const sel=$('near');if(!sel)return;sel.hidden=myRole!=='business';
  if(!nearSet&&myPrefs?.radius_mi&&nearZip()){nearSet=true;sel.value=String(myPrefs.radius_mi);if(![...sel.options].some(o=>o.value===sel.value))sel.value='';render()}}
function listingMiles(l,c){const tn=String(l.town||'').trim(),biz=String(myPrefs?.town||BPF[me]?.town||'').trim().toLowerCase();
  if(biz&&tn.toLowerCase()===biz)return 0;
  const z=String(ORGP[l.uid]?.zip||OZIP?.[l.uid]||'').slice(0,5),zp=z&&ZIPS.get(z);if(zp)return milesBetween(c,zp);
  const [nm,st]=tn.split(',').map(x=>x.trim()),t=(nm||'').toLowerCase().replace(/\s+(township|twp\.?|borough|boro)$/,'');if(!t||!ZCITY)return null;
  const ps=(ZCITY.get(t)||[]).filter(p=>!st||p.st===st.toUpperCase());let best=null;for(const p of ps){const d=milesBetween(c,p);if(best===null||d<best)best=d}return best}
{const _rrN=renderRole;renderRole=function(){_rrN();try{nearInit()}catch{}}}
$('near').onchange=()=>{nearSet=true;if($('near').value&&!nearZip()){$('near').value='';status('Add your ZIP code under Get alerts first, then pick a distance.');openPrefs();return}render()};
// ── Organizers approve or decline volunteer sign-ups ──
document.addEventListener('click',async e=>{const t=e.target.closest('[data-sudo]');if(!t)return;const ok=t.dataset.ok==='1';
  if(!ok&&t.dataset.sure!=='1'){t.dataset.sure='1';t.textContent='Tap again to decline';return}
  t.disabled=true;const {data,error}=await sb.rpc('decide_signup',{p_id:t.dataset.sudo,p_approve:ok});t.disabled=false;
  if(error){status(/decide_signup/.test(error.message||'')?'Run supabase/volunteer_approval.sql in Supabase first.':'Couldn’t do that: '+friendly(error.message));return}
  const r=rows.signups.find(x=>x.id===t.dataset.sudo);if(r)r.status=data||(ok?'approved':'declined');rebuild();render();
  setTimeout(()=>status(ok?`${r?.family||'They'} ${r?.family?'is':'are'} approved. We emailed them.`:`Declined. We let ${r?.family||'them'} know, and the spot is open again.`),0);loadAll()});
// ── Thank-you mailing list (CSV): $25 per fundraiser, free with a paid card order ──
let CSVP={},CSVOPEN=null;const CSV_PRICE=25;
function csvUnlocked(id){const c=CSVP[id],o=CO[id];return IS_ADMIN||c&&(c.status==='paid'||c.status==='free')||o&&(o.status==='paid'||o.status==='mailed')}
function csvBox(l){if(CSVOPEN!==l.id||csvUnlocked(l.id))return '';const c=CSVP[l.id];
  if(c&&c.status==='requested')return `<div class="crq"><b>Mailing list: waiting for payment ($${(+c.price).toFixed(2)})</b><div class="note2"><button type="button" class="btn primary" data-sqpay="csv" data-sqfor="${esc(l.id)}">Pay $${(+c.price).toFixed(2)} with Square</button> The download unlocks as soon as it’s paid. Questions? <a href="mailto:hello@hometownmatch.org?subject=Mailing%20list">hello@hometownmatch.org</a></div></div>`;
  return `<div class="crq"><h4 style="margin:0 0 4px">Get the thank-you mailing list</h4>
    <div class="note2">A spreadsheet (CSV) of every business that gave: name, mailing address and exactly what they gave, plus your return address. Ready for a mail merge, label printing or a mailing service. <b>$${CSV_PRICE.toFixed(2)}</b> for this fundraiser. Free if you have us mail your cards.</div>
    <div class="row" style="margin:10px 0 0"><button type="button" class="btn primary" data-csvbuy="${esc(l.id)}">Buy the mailing list · $${CSV_PRICE.toFixed(2)}</button><button type="button" class="btn outline" data-mailcsv="${esc(l.id)}">Not now</button><span class="err" data-csverr></span></div></div>`}
document.addEventListener('click',async e=>{const t=e.target.closest('[data-csvbuy]');if(!t)return;const id=t.dataset.csvbuy;if(SQ_ON){sqPay('csv',id,t);return}t.disabled=true;
  const {data,error}=await sb.rpc('request_mailing_list',{p_listing:id});t.disabled=false;
  if(error){const er=t.parentNode.querySelector('[data-csverr]');if(er)er.textContent=/request_mailing_list/.test(error.message||'')?'Run supabase/mailing_list_purchase.sql in Supabase first.':friendly(error.message);return}
  CSVP[id]={...(CSVP[id]||{}),listing_id:id,status:data?.status||'requested',price:data?.price||CSV_PRICE,link:data?.link||null};renderDash();
  setTimeout(()=>status(data?.status==='paid'?'It’s already unlocked. Tap Download mailing list.':data?.link?'Order placed. Pay with the Square button and we’ll unlock your list.':'Order placed. We’ll email you a secure payment link.'),0);
  if(data?.link)window.open(data.link,'_blank','noopener')});

// ── Admin: thank-you card orders, mailing list purchases, and sending cards through Lob ──
const LOBR={};
function cardOrdersCard(){const k='adm:cards',os=Object.values(CO).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))),cs=Object.values(CSVP).filter(c=>c.status!=='canceled').sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
  const open=os.filter(o=>o.status==='requested'||o.status==='invoiced'||o.status==='paid').length+cs.filter(c=>c.status==='requested').length;
  const lt=id=>{const l=LIST.find(x=>x.id===id);return l?`<a class="plink" href="#l-${esc(l.id)}">${esc(l.title)}</a> · ${esc(l.org)}`:'(fundraiser removed)'};
  const ST=['requested','invoiced','paid','mailed','canceled'];
  const res=o=>{const r=LOBR[o.id];if(!r)return '';if(r.err)return `<div class="err">${esc(r.err)}</div>`;if(!r.rows.length)return '<div class="note2">Nothing sent to Lob yet.</div>';
    const c=x=>r.rows.filter(y=>y.state===x).length;
    return `<div class="note2"><b>Lob:</b> ${c('accepted')} accepted · ${c('sending')} sending · ${c('failed')} failed${r.rows.some(y=>y.test_mode)?' <span class="tag amb">test key: nothing printed</span>':''}</div>${r.rows.map(y=>`<div class="note">${esc(y.business)}${y.gift?' ('+esc(y.gift)+')':''}: <b>${esc(y.state)}</b>${y.detail?' · '+esc(y.detail):''}</div>`).join('')}`};
  return `<div class="drow"><div class="dtop">${collBtn(k)}<div><h3>Thank-you card orders</h3><div class="dmeta">Organizers pay with Square and the order switches to <b>Paid</b> by itself (you can also change it by hand). Then tap <b>Send with Lob</b> to mail each business its own letter. <b>Lob results</b> shows what Lob accepted.</div></div>${open?`<span class="dstat" style="background:#fff1d6;color:#8a4b00">${open} open</span>`:''}</div>
    <div data-collbody="${k}"${isColl(k)?' hidden':''}>
    ${os.map(o=>`<div class="req arow"><div class="umain"><b>${esc(CARD_NAME[o.style]||o.style)} · ${o.cards} card${o.cards===1?'':'s'} · ${money(+o.total)}</b><span class="note">${lt(o.listing_id)} · ordered ${esc(new Date(o.created_at).toLocaleDateString())}</span></div>
      <div class="uact"><select data-costatus="${esc(o.id)}" aria-label="Order status">${ST.map(s=>`<option value="${s}"${o.status===s?' selected':''}>${{requested:'Waiting for payment',invoiced:'Payment link sent',paid:'Paid',mailed:'Mailed',canceled:'Canceled'}[s]}</option>`).join('')}</select>
      ${o.status==='paid'||o.status==='mailed'?`<button type="button" class="bn small" data-lobsend="${esc(o.id)}">Send with Lob</button><button type="button" class="ghost small" data-lobres="${esc(o.id)}">Lob results</button><button type="button" class="ghost small" data-lobcsv="${esc(o.id)}">Letters CSV</button>`:'<span class="note">Send with Lob once paid</span>'}</div>
      <div class="afull">${res(o)}</div></div>`).join('')||'<div class="note2">No card orders yet.</div>'}
    <h4 style="margin:14px 0 4px">Mailing list purchases ($${CSV_PRICE.toFixed(2)})</h4>
    ${cs.map(c=>`<div class="req arow"><div class="umain"><b>${lt(c.listing_id)}</b><span class="note">$${(+c.price).toFixed(2)} · ${esc(new Date(c.created_at).toLocaleDateString())}</span></div><div class="uact">${c.status==='requested'?`<span class="tag amb">Waiting for payment</span><button type="button" class="bn small" data-csvset="${esc(c.id)}" data-st="paid">Mark paid</button><button type="button" class="ghost small" data-csvset="${esc(c.id)}" data-st="free">Give free</button><button type="button" class="ghost small" data-csvset="${esc(c.id)}" data-st="canceled">Cancel</button>`:`<span class="tag g">${c.status==='free'?'Free':'Paid'}</span>`}</div></div>`).join('')||'<div class="note2">No mailing list purchases yet.</div>'}
    </div></div>`}
document.addEventListener('change',async e=>{const s=e.target.closest&&e.target.closest('[data-costatus]');if(!s)return;const o=Object.values(CO).find(x=>x.id===s.dataset.costatus);
  if(!confirm(`Change this order to “${s.value}”?`)){s.value=o?.status||s.value;return}
  const {error}=await sb.from('card_orders').update({status:s.value}).eq('id',s.dataset.costatus);if(error){status('Couldn’t change it: '+friendly(error.message));s.value=o?.status;return}
  if(o)o.status=s.value;renderAdmin();setTimeout(()=>status('Order updated.'),0)});
document.addEventListener('click',async e=>{const t=e.target.closest('[data-lobsend],[data-lobres],[data-lobcsv],[data-csvset]');if(!t)return;
  const miss=m=>/admin_lob|admin_set_csv/.test(m||'')&&/function|schema cache/i.test(m||'');
  if(t.dataset.csvset){t.disabled=true;const {error}=await sb.rpc('admin_set_csv_purchase',{p_id:t.dataset.csvset,p_status:t.dataset.st});t.disabled=false;
    if(error){status(miss(error.message)?'Run supabase/mailing_list_purchase.sql in Supabase first.':'Couldn’t do that: '+friendly(error.message));return}
    const c=Object.values(CSVP).find(x=>x.id===t.dataset.csvset);if(c)c.status=t.dataset.st;renderAdmin();setTimeout(()=>status(t.dataset.st==='canceled'?'Canceled.':'Unlocked. We emailed the organizer.'),0);return}
  const id=t.dataset.lobsend||t.dataset.lobres||t.dataset.lobcsv;
  if(t.dataset.lobcsv){t.disabled=true;const {data,error}=await sb.rpc('admin_lob_csv',{p_order:id});t.disabled=false;
    if(error){status(miss(error.message)?'Run supabase/lob.sql in Supabase first.':'Couldn’t make it: '+friendly(error.message));return}
    const rows=data||[],cols=['name','company','address_line1','address_line2','address_city','address_state','address_zip','address_country','gift','fundraiser','message','from_name','from_address_line1','from_address_line2','from_address_city','from_address_state','from_address_zip'];
    const cell=v=>{v=v==null?'':String(v);return /[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
    const csv=[cols.join(','),...rows.map(r=>cols.map(c=>cell(r[c])).join(','))].join('\r\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='letters-'+slugify(LIST.find(x=>x.id===Object.values(CO).find(o=>o.id===id)?.listing_id)?.title||id.slice(0,8))+'.csv';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);
    status(`Letters CSV downloaded: ${rows.length} letter${rows.length===1?'':'s'}.`);return}
  if(t.dataset.lobsend){const o=Object.values(CO).find(x=>x.id===id);if(!confirm(`Send ${o?.cards||''} letter${o?.cards===1?'':'s'} to Lob now? With a live key, Lob prints and mails them and bills your Lob account. Businesses already sent are skipped.`))return;
    t.disabled=true;const {data,error}=await sb.rpc('admin_lob_send',{p_order:id});t.disabled=false;
    if(error){status(miss(error.message)?'Run supabase/lob.sql in Supabase first.':'Lob: '+friendly(error.message));return}
    status(data?`Sent ${data} letter${data===1?'':'s'} to Lob. Checking results…`:'Nothing new to send: every letter was already sent.');setTimeout(()=>document.querySelector(`[data-lobres="${CSS.escape(id)}"]`)?.click(),4000);return}
  t.disabled=true;const {data,error}=await sb.rpc('admin_lob_results',{p_order:id});t.disabled=false;
  LOBR[id]=error?{err:miss(error.message)?'Run supabase/lob.sql in Supabase first.':friendly(error.message)}:{rows:data||[]};renderAdmin()});
// ── Organizers: automatically approve volunteer sign-ups (switch in Families) ──
let VSET=null;
document.addEventListener('change',async e=>{const c=e.target.closest&&e.target.closest('[data-volauto]');if(!c)return;const owner=c.dataset.volauto,on=c.checked;c.disabled=true;
  const {data,error}=await sb.rpc('set_volunteer_auto',{p_owner:owner,p_on:on});c.disabled=false;
  if(error){c.checked=!on;status(/set_volunteer_auto/.test(error.message||'')?'Run supabase/volunteer_auto.sql in Supabase first.':'Couldn’t change it: '+friendly(error.message));return}
  (VSET=VSET||{})[owner]=on;renderDash();setTimeout(()=>status(on?`Volunteers are now approved automatically.${data?` ${data} waiting sign-up${data===1?' was':'s were'} approved.`:''}`:'Volunteer sign-ups will wait for your approval.'),0);if(data)loadAll()});
// Logo note: an older logo saved as .webp can't be printed on mailed letters; ask for a PNG or JPG.
const logoWebp=u=>/\.webp($|\?)/i.test(u||'');
function logoLetterNote(owner){const u=ORGP[owner]?.logo_url;
  if(!u)return '<div class="note2" style="margin-top:6px"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="m4 18 5-5 4 4 3-3 4 4"/></svg> Add your logo (a <b>PNG or JPG</b> file) on your organization page and it’s printed at the top of every letter. Without one, your organization’s name is used.</div>';
  if(logoWebp(u))return '<div class="note2" style="margin-top:6px;color:#8a4b00"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="m4 18 5-5 4 4 3-3 4 4"/></svg> Your logo needs to be uploaded again as a <b>PNG or JPG</b> file to print on your letters (open your organization page and tap Upload). Until then, your organization’s name is used.</div>';return ''}
{const _cob=cardOrderBox;cardOrderBox=function(l){const h=_cob(l);return h&&CRQ===l.id&&!CO[l.id]?h.replace('<div class="crqsum"',logoLetterNote(l.uid)+'<div class="crqsum"'):h}}
// Old logos saved as .webp can't be printed on mailed letters: convert them to PNG in the background
// the next time one of the organization's organizers opens the site.
const logoFixed=new Set();
async function fixWebpLogos(){if(!me||myRole!=='organizer')return;
  for(const o of Object.values(ORGP)){if(!logoWebp(o.logo_url)||logoFixed.has(o.owner))continue;let mine=false;try{mine=o.owner===me||MANAGE.has(o.owner)||ORGS.some(g=>g.id===o.owner)}catch{}
    if(!mine)continue;logoFixed.add(o.owner);
    try{const r=await fetch(o.logo_url);if(!r.ok)continue;const png=await readImg(await r.blob(),900,true);if(!png||png.type!=='image/png')continue;
      const url=await upImg(png);const {error}=await sb.from('org_profiles').update({logo_url:url,updated_at:new Date().toISOString()}).eq('owner',o.owner);if(!error)o.logo_url=url}catch{}}}
{const _rrL=renderRole;renderRole=function(){_rrL();setTimeout(()=>fixWebpLogos(),1500)}}

// ── Pay with Square (edge function square-checkout makes the payment link; square-webhook marks it paid) ──
const SQ_ON=true;
async function sqPay(kind,id,btn){if(btn)btn.disabled=true;status('Opening Square checkout…');
  const {data,error}=await sb.functions.invoke('square-checkout',{body:{kind,listing_id:id||null}});
  let msg=data?.error;if(error&&!msg){try{msg=(await error.context?.json?.())?.error}catch{}msg=msg||'Couldn’t reach Square. Please try again in a minute.'}
  if(msg||!data?.url){if(btn)btn.disabled=false;status(msg||'Couldn’t start checkout.');return}
  location.href=data.url}
document.addEventListener('click',e=>{const t=e.target.closest('[data-sqpay]');if(t)sqPay(t.dataset.sqpay,t.dataset.sqfor,t)});
{const qp=new URLSearchParams(location.search),k=qp.get('paid');if(k){history.replaceState(null,'',location.pathname+location.hash);
  const say=()=>status(k==='test'?'Test payment done. You’ll get an email when Square confirms it (usually within a minute).':k==='csv'?'Thanks for your payment! Your mailing list unlocks in a moment. We’ll email you too.':'Thanks for your payment! We’ll mail your letters and email you when they’re on the way.');
  setTimeout(say,1500);let n=0;const tick=setInterval(()=>{if(++n>4)return clearInterval(tick);try{loadAll().then(()=>setTimeout(say,0))}catch{}},4000)}}

// ── Admin: add people to an organization (co-organizer or volunteer family) ──
let UMAN=null,UORG=null,ORGOPTS=null;const UORGS={};
function uorgPanel(u){const cur=UORGS[u.id];
  return `<div class="crq" style="margin:0 0 10px"><b>${esc(u.name||u.email)}’s organizations</b>
    <div class="note2" style="margin:6px 0">${!cur?'Loading…':cur.length?cur.map(c=>`<div class="row" style="margin:4px 0;align-items:center"><span>${esc(c.name||'(no name)')} · ${c.kind==='family'?'Volunteer family':'Co-organizer'}${c.status&&c.status!=='active'&&c.status!=='approved'?' ('+esc(c.status)+')':''}</span><button type="button" class="ghost small danger" data-uorgrm="${esc(u.id)}" data-org="${esc(c.org)}" data-kind="${esc(c.kind)}">Remove</button></div>`).join(''):'Not part of any organization yet.'}</div>
    <div class="row" style="margin:8px 0 0;align-items:center;flex-wrap:wrap;gap:6px"><select data-uorgpick aria-label="Organization">${ORGOPTS?'<option value="">Choose an organization…</option>'+ORGOPTS.map(o=>`<option value="${esc(o.id)}">${esc(o.name)}</option>`).join(''):'<option value="">Loading…</option>'}</select>
    <select data-uorgas aria-label="Add as"><option value="co-organizer">as a co-organizer</option><option value="family">as a volunteer family</option></select>
    <button type="button" class="btn primary small" data-uorgadd="${esc(u.id)}">Add</button></div>
    <div class="note" style="margin-top:4px">Co-organizers can run the organization’s fundraisers (their account becomes an approved Organizer). Families are approved right away and can sign up to volunteer. We email them either way.</div></div>`}
async function uorgLoad(id){const [a,b]=await Promise.all([ORGOPTS?{data:ORGOPTS}:sb.rpc('admin_org_options'),sb.rpc('admin_user_orgs',{p_user:id})]);
  if(a.error||b.error){const m=(a.error||b.error).message||'';status(/admin_(org_options|user_orgs)/.test(m)?'Run supabase/admin_org_members.sql in Supabase first.':'Couldn’t load organizations: '+m);UORGS[id]=[];}
  else{ORGOPTS=a.data||[];UORGS[id]=b.data||[]}const bd=document.querySelector('[data-ubody]');if(bd)bd.innerHTML=peopleBody()}
document.addEventListener('click',e=>{const t=e.target.closest('[data-uman]');if(!t)return;const id=t.dataset.uman;const open=UMAN===id||UORG===id;UMAN=open?null:id;if(open)UORG=null;const x=document.querySelector('[data-ubody]');if(x)x.innerHTML=peopleBody()});
document.addEventListener('click',async e=>{const t=e.target.closest('[data-uorgs],[data-uorgadd],[data-uorgrm]');if(!t)return;const bd=()=>{const x=document.querySelector('[data-ubody]');if(x)x.innerHTML=peopleBody()};
  if(t.dataset.uorgs){const id=t.dataset.uorgs;UORG=UORG===id?null:id;bd();if(UORG)uorgLoad(id);return}
  if(t.dataset.uorgadd){const id=t.dataset.uorgadd,box=t.closest('.crq'),org=box.querySelector('[data-uorgpick]').value,as=box.querySelector('[data-uorgas]').value,u=USERS.find(x=>x.id===id),on=ORGOPTS.find(o=>o.id===org)?.name;
    if(!org){status('Choose an organization first.');return}
    if(as==='co-organizer'&&u?.role!=='organizer'&&!confirm(`Make ${u?.name||u?.email} a co-organizer of ${on}? Their account type will change to Organizer.`))return;
    t.disabled=true;const {data,error}=await sb.rpc('admin_add_to_org',{p_user:id,p_org:org,p_as:as});t.disabled=false;
    if(error){status(/admin_add_to_org/.test(error.message||'')?'Run supabase/admin_org_members.sql in Supabase first.':'Couldn’t add them: '+friendly(error.message));return}
    status(data==='already'?`${u?.name||u?.email} is already a co-organizer of ${on}.`:`${u?.name||u?.email} is now ${as==='family'?'a volunteer family with':'a co-organizer of'} ${on}. We emailed them.`);
    await uorgLoad(id);loadAll();return}
  if(t.dataset.uorgrm){const id=t.dataset.uorgrm;if(t.dataset.sure!=='1'){t.dataset.sure='1';t.textContent='Tap again to remove';return}
    t.disabled=true;const {error}=await sb.rpc('admin_remove_from_org',{p_user:id,p_org:t.dataset.org,p_kind:t.dataset.kind});
    if(error){t.disabled=false;status('Couldn’t remove them: '+friendly(error.message));return}status('Removed from the organization.');await uorgLoad(id);loadAll()}});
// ── Admin: $1 test of Square checkout (sandbox test card 4111 1111 1111 1111) ──
let SQP=null;
function squareTestCard(){if(!IS_ADMIN)return '';if(SQP===null){SQP=false;sb.from('square_payments').select('*').order('created_at',{ascending:false}).limit(50).then(({data})=>{SQP=data||[];renderAdmin()})}
  const k='adm:sqp',ps=(SQP||[]).filter(x=>x.status==='paid'||x.kind!=='test'),W={csv:'Mailing list',letters:'Letters',test:'Test'};
  const row=x=>{const l=LIST.find(y=>y.id===x.listing_id);return `<div class="req arow"><div class="umain"><b>${W[x.kind]||x.kind} · ${money(x.amount_cents/100)}</b><span class="note">${l?esc(l.title)+' · '+esc(l.org)+' · ':''}${esc(new Date(x.created_at).toLocaleString())}</span></div><div class="uact"><span class="tag ${x.status==='paid'?'g':'amb'}">${x.status==='paid'?'Paid':'Link opened, not paid'}</span></div></div>`};
  return `<div class="drow"><div class="dtop">${collBtn(k)}<div><h3>Square payments</h3><div class="dmeta">Payments made on the site. Refunds are done in your Square Dashboard. The $1 test button charges a real card while Square is live.</div></div><button type="button" class="btn outline small" data-sqpay="test" data-sqfor="">Test · $1</button></div>
    <div data-collbody="${k}"${isColl(k)?' hidden':''}>${SQP===false?'<div class="note2">Loading…</div>':ps.map(row).join('')||'<div class="note2">No payments yet.</div>'}</div></div>`}

// ── Admin: send a reminder for a pending invite (automatic ones go out every 48 hours, up to 5, then the person moves to the Reminders used up bucket) ──
let REMS={};
document.addEventListener('click',async e=>{const t=e.target.closest('[data-pendremind]');if(!t)return;const [kind,id]=t.dataset.pendremind.split('|');
  t.disabled=true;const {data,error}=await sb.rpc('admin_remind_invite',{p_kind:kind,p_id:id});t.disabled=false;
  if(error){status(/admin_remind_invite/.test(error.message||'')?'Run supabase/invite_reminders.sql in Supabase first.':'Couldn’t send it: '+friendly(error.message));return}
  if(!data){status('That invitation was already answered or removed.');loadAll();return}
  const k=kind+'|'+id;REMS[k]={n:(REMS[k]?.n||0)+1,last_sent:new Date().toISOString()};renderAdmin();setTimeout(()=>status('Reminder sent.'),0)});

// ── Admin: tabs and a "needs your attention" list so the page isn't one long scroll ──
let ADMTAB='overview';try{ADMTAB=localStorage.getItem('hm-admtab')||'overview'}catch{}
const ADM_TABS=[['overview','Overview'],['people','People & organizations'],['money','Orders & payments'],['invites','Invites']];
const ADM_SEC={'Reported posts':'overview','Fundraisers':'overview','Organizers':'people','Site users':'people','Organizations':'people','Thank-you card orders':'money','Square payments':'money','Pending invitations':'invites','Add an organizer':'invites'};
function admTodo(){const co=Object.values(CO||{}),cs=Object.values(CSVP||{});
  return [[ADM.filter(o=>o.status==='pending').length,'organizer','organizers','waiting for approval','people'],
    [REPORTS.length,'reported post','reported posts','to review','overview'],
    [co.filter(o=>o.status==='paid').length,'paid letter order','paid letter orders','ready to Send with Lob','money'],
    [co.filter(o=>o.status==='requested'||o.status==='invoiced').length,'letter order','letter orders','waiting for payment','money'],
    [cs.filter(c=>c.status==='requested').length,'mailing list','mailing lists','waiting for payment','money'],
    [(PEND||[]).filter(r=>r.kind==='family request').length,'family','families','waiting for an organizer','invites'],
    [(PEND||[]).filter(r=>r.kind!=='family request').length,'invitation','invitations','not answered yet','invites']].filter(x=>x[0]>0)}
function admTabCount(k){return admTodo().filter(x=>x[4]===k&&x[3]!=='not answered yet').reduce((a,x)=>a+x[0],0)}
{const _ra=renderAdmin;renderAdmin=function(){_ra.apply(this,arguments);const box=$('adminList');if(!IS_ADMIN||!box)return;
  if(!ADM_TABS.some(t=>t[0]===ADMTAB))ADMTAB='overview';
  const todo=admTodo();
  const bar=document.createElement('div');bar.className='admtabs';bar.setAttribute('role','tablist');
  bar.innerHTML=ADM_TABS.map(([k,t])=>{const n=admTabCount(k);return `<button type="button" role="tab" aria-selected="${ADMTAB===k}" class="${ADMTAB===k?'on':''}" data-admtab="${k}">${t}${n?` <span class="admn">${n}</span>`:''}</button>`}).join('');
  const att=document.createElement('div');att.className='drow admatt';att.dataset.admtabof='overview';
  att.innerHTML=`<div class="dtop"><div><h3>Needs your attention</h3></div></div>${todo.length?todo.map(([n,s1,pl,what,tab])=>`<button type="button" class="admtodo" data-admtab="${tab}"><b>${n}</b> ${n===1?s1:pl} ${what}<span aria-hidden="true">›</span></button>`).join(''):'<div class="note2">All caught up. ✓</div>'}`;
  const st=box.querySelector('.astats');if(st){st.dataset.admtabof='overview';st.after(att)}else box.prepend(att);
  box.prepend(bar);
  box.querySelectorAll('.drow').forEach(d=>{if(!REPORTS.length&&d.querySelector('h3')?.textContent.trim()==='Reported posts'){d.remove();return}if(d.dataset.admtabof)return;const h=d.querySelector('h3')?.textContent.trim();d.dataset.admtabof=ADM_SEC[h]||'overview'});
  box.querySelectorAll('[data-admtabof]').forEach(d=>d.hidden=d.dataset.admtabof!==ADMTAB)}}
document.addEventListener('click',e=>{const t=e.target.closest('[data-admtab]');if(!t)return;ADMTAB=t.dataset.admtab;try{localStorage.setItem('hm-admtab',ADMTAB)}catch{}
  renderAdmin();const bar=document.querySelector('.admtabs');if(bar&&bar.getBoundingClientRect().top<0)bar.scrollIntoView({block:'start'})});
// Add to calendar
function calWhen(l,mine){const jt=(mine||[]).filter(j=>j.st!=='declined'&&j.time).map(j=>j.time)[0];const x=eventStart({eventDate:l.eventDate,time:jt||l.time});const base=l.eventDate.replace(/-/g,'');
  if(!x||!x.timed)return{s:base,e:new Date(+new Date(l.eventDate+'T00:00')+864e5),allDay:true};
  const p=n=>String(n).padStart(2,'0'),f=d=>d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+'T'+p(d.getHours())+p(d.getMinutes())+'00';const st=new Date(x.at);return{s:f(st),e:f(new Date(+st+36e5*2)),allDay:false}}
function calInfo(l,mine){const w=calWhen(l,mine);const p=n=>String(n).padStart(2,'0');const e=w.allDay?w.e.getFullYear()+p(w.e.getMonth()+1)+p(w.e.getDate()):w.e;
  const jobs=(mine||[]).filter(j=>j.st!=='declined').map(j=>j.job+(j.time?' ('+j.time+')':'')).join(', ');
  return{s:w.s,e,allDay:w.allDay,title:l.title+(l.org?' – '+l.org:''),loc:l.venue||'',desc:(jobs?'Your volunteer job: '+jobs+'. ':'')+'Hometown Match'}}
function calGoogle(l,mine){const c=calInfo(l,mine);return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent(c.title)+'&dates='+c.s+'/'+c.e+'&details='+encodeURIComponent(c.desc)+'&location='+encodeURIComponent(c.loc)}
function calIcs(l,mine){const c=calInfo(l,mine),q=t=>String(t).replace(/\\/g,'\\\\').replace(/[,;]/g,'\\$&').replace(/\r?\n/g,'\\n'),k=c.allDay?';VALUE=DATE':'';
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Hometown Match//EN','BEGIN:VEVENT','UID:'+l.id+'@hometownmatch.org','DTSTAMP:'+new Date().toISOString().replace(/[-:]|\.\d+/g,''),'DTSTART'+k+':'+c.s,'DTEND'+k+':'+c.e,'SUMMARY:'+q(c.title),'LOCATION:'+q(c.loc),'DESCRIPTION:'+q(c.desc),'END:VEVENT','END:VCALENDAR'].join('\r\n')}
document.addEventListener('click',e=>{const t=e.target.closest('[data-cal]');if(!t)return;const l=LIST.find(x=>x.id===t.dataset.cal);if(!l)return;
  const mine=(signups[me]||[]).filter(s=>s.eventId===l.id).map(s=>{const j=(l.shifts||[]).find(j=>j.id===s.shiftId);return j&&{...j,st:s.status}}).filter(Boolean);
  const u=URL.createObjectURL(new Blob([calIcs(l,mine)],{type:'text/calendar'})),a=document.createElement('a');a.href=u;a.download='event.ics';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)});
document.addEventListener('click',e=>{const c=e.target.closest('[data-clamp]');if(c&&!e.target.closest('a'))c.classList.toggle('open')});
document.addEventListener('click',e=>{const t=e.target.closest('[data-evtoggle]');if(!t)return;const id=t.dataset.evtoggle,card=t.closest('article'),m=card&&card.querySelector('.evmore');if(!m)return;
  const open=m.hidden;m.hidden=!open;if(open)OPENEV.add(id);else OPENEV.delete(id);t.textContent=open?'Hide details':'Details';t.setAttribute('aria-expanded',open)});
// Links from other pages: /#signin opens sign-in, /#join opens sign-up (when signed out).
function routeAuth(){const h=location.hash;if(h!=='#signin'&&h!=='#join')return;history.replaceState(null,'',location.pathname+location.search);if(!me)setTimeout(()=>openAuth(h==='#signin'?'in':'up'),0)}
window.addEventListener('hashchange',routeAuth);
// ── Sign in ─────────────────────────────────────────────────────────────────
let myRole=null,myEmail='',myName='',tipShown=false;
const ROLE_NAMES={organizer:'Organizer',business:'Business',family:'Family / volunteer'};
function renderAuth(email){if(email!==undefined)myEmail=email;email=myEmail;document.body.classList.toggle('signedin',!!me);try{renderRole()}catch{}
  $('authbar').innerHTML=me?`${IS_ADMIN?`<a class="rolechip admin" href="#admin" title="Open the admin page${myRole?' (you are also '+esc(ROLE_NAMES[myRole]||'')+')':''}">Admin</a>`:myRole?`<span class="rolechip">${esc(ROLE_NAMES[myRole]||'')}</span>`:''}${myRole==='organizer'?`<a class="who" id="whoName" href="#dash" title="Open your dashboard (signed in as ${esc(email||'')})">${esc(whoName())}</a>`:`<span class="who" id="whoName" title="Signed in as ${esc(email||'')}">${esc(whoName())}</span>`}<button type="button" class="btn outline" id="signOut">Sign out</button>`
    :`<button type="button" class="btn outline" id="signIn">Sign in</button><button type="button" class="btn primary" id="signUp">Join free</button>`;
}
let authMode='in';
function setAuthMode(m){authMode=m;const up=m==='up';
  $('tabIn').setAttribute('aria-selected',String(!up));$('tabUp').setAttribute('aria-selected',String(up));
  document.querySelectorAll('#authForm [data-up]').forEach(el=>el.hidden=!up);document.querySelectorAll('#authForm [data-in]').forEach(el=>el.hidden=up);
  $('aSubmit').textContent=up?'Create account':'Sign in';$('aPassLabel').textContent=up?'Choose a password (8 or more characters)':'Password';
  $('aPass').autocomplete=up?'new-password':'current-password';
  $('aIntro').textContent=up?'New to Hometown Match? Enter your email, choose a password, and tell us who you are.':'Welcome back. Enter the email and password you signed up with.';$('aErr').textContent=''}
function openAuth(m){setAuthMode(m||'up');$('authForm').hidden=false;$('aEmail').focus();$('authForm').scrollIntoView({block:'center'})}
document.addEventListener('click',e=>{const t=e.target.closest('[data-amode]');if(t){setAuthMode(t.dataset.amode);$('aEmail').focus()}});
$('aCancel').onclick=()=>{$('authForm').hidden=true};
$('resetForm').addEventListener('submit',async e=>{e.preventDefault();
  const p1=$('rPass').value,p2=$('rPass2').value;
  if(p1.length<8){$('rpErr').textContent='Use 8 or more characters.';return}
  if(p1!==p2){$('rpErr').textContent='The two passwords don’t match.';return}
  $('rpErr').textContent='Saving…';
  const r=await sb.auth.updateUser({password:p1});
  if(r.error){$('rpErr').textContent=r.error.message;return}
  $('resetForm').hidden=true;$('rPass').value=$('rPass2').value='';status('Your password has been changed. You are signed in.');
});
$('authForm').addEventListener('submit',async e=>{e.preventDefault();
  const mode=e.submitter?.dataset.mode==='forgot'?'forgot':authMode,email=$('aEmail').value.trim(),password=$('aPass').value;
  if(mode==='forgot'){
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){$('aErr').textContent='Enter your email above first, then tap Forgot password.';return}
    $('aErr').textContent='Sending…';
    const r=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});
    $('aErr').textContent=r.error?(/rate limit/i.test(r.error.message)?'Too many emails were sent recently. Please try again in an hour.':r.error.message):'If that email has an account, a reset link is on its way. Check your inbox and spam folder.';
    return}
  if(!email||password.length<8){$('aErr').textContent='Enter your email and a password of at least 8 characters.';return}
  const role=document.querySelector('input[name=aRole]:checked')?.value;
  if(mode==='up'&&!role){$('aErr').textContent='Choose Organizer, Business or Family / volunteer.';return}
  const name=$('aName').value.trim();
  if(mode==='up'&&!name){$('aErr').textContent='Add your business, organization or family name.';return}
  $('aErr').textContent='Working…';
  const r=mode==='up'?await sb.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname,data:{role,name}}}):await sb.auth.signInWithPassword({email,password});
  if(r.error){$('aErr').textContent=/invalid login/i.test(r.error.message)?'That email and password don\u2019t match an account. New here? Tap Create account above.':/already registered/i.test(r.error.message)?(setTimeout(()=>{setAuthMode('in');$('aEmail').value=email;$('aPass').value='';$('aPass').focus();$('aErr').textContent='You already have an account with this email, so sign in instead. Forgot your password? Use Forgot password.'},0),''):r.error.message;return}
  if(mode==='up'&&!r.data.session){$('aErr').textContent='Check your email for a link to confirm your account, then sign in.';return}
  $('authForm').hidden=true;$('aPass').value='';if(mode==='in')goDash=true;
});

// ── Start ───────────────────────────────────────────────────────────────────
render();renderAuth();
const cfg=window.HM_CONFIG||{};
if(!cfg.url||!cfg.key||!window.supabase){status('This board is not connected to its database yet.');document.querySelectorAll('[data-open]').forEach(b=>b.disabled=true)}
else{
  sb=window.supabase.createClient(cfg.url,cfg.key);
  sb.auth.onAuthStateChange((_e,session)=>{if(_e==='PASSWORD_RECOVERY'){$('authForm').hidden=true;$('resetForm').hidden=false;setTimeout(()=>{$('rPass').focus();$('resetForm').scrollIntoView({block:'center'})},50)}const id=session?.user?.id||null;const changed=id!==me;me=id;canWrite=!!me;renderAuth(session?.user?.email);if(changed){openPledge=null;openJoin=null;soon()}});
  loadAll();
  sb.channel('board').on('postgres_changes',{event:'*',schema:'public'},soon).subscribe();
}
}
