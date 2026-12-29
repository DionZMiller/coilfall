/* DUSKCOIL UI: screens, button feel, accounts, trophies, profile. Loaded after the main script + content.js */
(function(){
  const $=id=>document.getElementById(id);
  document.documentElement.style.setProperty('--coinimg','url('+sprite('coin').toDataURL()+')');
  const protoFile=location.protocol==='file:'||/github\.io$/.test(location.hostname); // no game server here: solo + bot practice only

  // ---------- screens ----------
  function show(mode){
    screenMode=mode;
    $('screenTitle').hidden=mode!=='title';$('screenMenu').hidden=mode!=='menu';
    $('singleUI').hidden=mode!=='single';$('mpUI').hidden=mode!=='mp';
    if(mode==='menu'){$('mapPick').hidden=true;$('lvlPick').hidden=true;$('modes').hidden=false;$('menuNote').textContent='';}
  }
  window.showScreen=show;
  $('startBtn').onclick=()=>{initAudio();show('menu');};
  $('menuBtn').onclick=()=>{state='ready';show('menu');};

  // single player: pick a map
  const mg=$('mapGrid');
  Object.entries(MAPS1).forEach(([id,m])=>{
    const b=document.createElement('button');b.className='btn';b.textContent=m.name;
    b.onclick=()=>{setMap1(id);state='ready';reset();show('single');};mg.appendChild(b);
  });
  $('modeSingle').onclick=()=>{$('modes').hidden=true;$('mapPick').hidden=false;};
  $('mapBack').onclick=()=>{$('mapPick').hidden=true;$('modes').hidden=false;};
  const needServer=()=>{if(protoFile){$('menuNote').textContent='Online and Local multiplayer need the game server (run  node server.js ). Single Player and Bot Practice work everywhere.';return true;}return false;};
  let pendingMode=null;
  const pickLevel=m=>{pendingMode=m;$('modes').hidden=true;$('lvlPick').hidden=false;};
  $('lvlBack').onclick=()=>{$('lvlPick').hidden=true;$('modes').hidden=false;};
  document.querySelectorAll('#lvlPick [data-l]').forEach(b=>b.onclick=()=>{window.botLevel=b.dataset.l;localStorage.setItem('snakeBotLvl',b.dataset.l);$('lvlPick').hidden=true;if(pendingMode==='local')goLocal();else window.startMP&&startMP('bots');});
  window.botLevel=localStorage.getItem('snakeBotLvl')||'medium';
  // round length for Bot Practice: 1, 3, 5 or 10 minutes, or Mixed (each round random)
  window.roundSecs=localStorage.getItem('snakeRoundSecs')===null?180:+localStorage.getItem('snakeRoundSecs');
  const markTime=()=>document.querySelectorAll('#timePick [data-t]').forEach(b=>b.classList.toggle('on',+b.dataset.t===window.roundSecs));
  document.querySelectorAll('#timePick [data-t]').forEach(b=>b.onclick=()=>{window.roundSecs=+b.dataset.t;localStorage.setItem('snakeRoundSecs',String(window.roundSecs));markTime();b.blur();});
  markTime();
  $('modeOnline').onclick=()=>{if(!(window.SB&&SB.ready)&&needServer())return;$('menuNote').textContent='';window.startMP&&startMP('online');};
  $('modeBots').onclick=()=>pickLevel('bots');
  $('modeLocal').onclick=()=>{if(needServer())return;pickLevel('local');};
  async function goLocal(){
    try{const i=await (await fetch('/api/info')).json();$('menuNote').textContent=i.lanUrls&&i.lanUrls.length?'Friends on your Wi-Fi: open '+i.lanUrls.join('  or  ')+' and pick Local Multiplayer':'';}catch(e){}
    window.startMP&&startMP('local');
  }

  // ---------- satisfying buttons ----------
  document.addEventListener('mouseover',e=>{const b=e.target.closest&&e.target.closest('button:not(:disabled)');if(b&&!b.contains(e.relatedTarget))sfx('hover');});
  document.addEventListener('pointerdown',e=>{if(e.target.closest&&e.target.closest('button:not(:disabled)')){initAudio();sfx('thunk');}},true);

  // ---------- modals ----------
  window.openModal=openModal;window.closeModals=closeModals;
  function openModal(id){shopOpen=true;if(state==='playing')state='paused';$(id).hidden=false;}
  function closeModals(){['authModal','profModal','achModal','adminModal','boostModal','lbModal'].forEach(i=>$(i).hidden=true);shopOpen=!$('shop').hidden||!$('settings').hidden;}
  addEventListener('keydown',e=>{if(e.key==='Escape')closeModals();});
  ['authClose','profClose','achClose'].forEach(i=>$(i).onclick=closeModals);

  // ---------- accounts ----------
  const KEYS=['snakeCoins','snakeOwned','snakeSkin','snakeHats','snakeHat','snakeAcc','snakeCustom','snakePrism','snakeDiff','snakeBest','snakeAudio','snakeMap','snakeStats','snakeAch','snakeTitle','snakeNameColor','snakeUps','snakePacks','snakeMega','snakeHatMods'];
  const collect=()=>{const d={};KEYS.forEach(k=>{const v=localStorage.getItem(k);if(v!==null)d[k]=v;});return d;};
  const applySave=d=>{KEYS.forEach(k=>localStorage.removeItem(k));Object.entries(d||{}).forEach(([k,v])=>{if(KEYS.includes(k)&&typeof v==='string')localStorage.setItem(k,v);});};
  const sb=window.SB&&SB.client;
  const token=()=>localStorage.getItem('snakeToken'),user=()=>localStorage.getItem('snakeUser'),uid=()=>localStorage.getItem('snakeUid');
  // admin stays on after the login session expires (only an explicit log out removes it), so the local cheat tools keep working
  const admin=()=>{if(localStorage.getItem('snakeAdmin')==='1'&&!!token())localStorage.setItem('snakeAdminSticky','1');return localStorage.getItem('snakeAdminSticky')==='1';};
  window.Account={token,user,admin};
  const clearSession=()=>['snakeToken','snakeUser','snakeUid','snakeAdmin','snakeLastPush','snakeSyncedAt'].forEach(k=>localStorage.removeItem(k));
  function refreshAcct(){$('acctBtn').textContent=user()?('👤 '+user()):'Log in / Sign up';$('adminBtn').hidden=!admin();}
  refreshAcct();
  if(sb)sb.auth.onAuthStateChange((ev,s)=>{
    if(ev==='PASSWORD_RECOVERY'){window.setTimeout(()=>window.openNewPass&&openNewPass(),0);return;}
    if(ev==='SIGNED_IN'&&s&&!uid()&&!window.SB_RECOVERY){ // arrived from the email-confirmation link: finish the login
      setTimeout(async()=>{const pr=await sb.from('profiles').select('username,data,is_admin,updated_at').eq('id',s.user.id).single();
        if(pr.error)return;
        localStorage.setItem('snakeToken',s.access_token);localStorage.setItem('snakeUser',pr.data.username);localStorage.setItem('snakeUid',s.user.id);localStorage.setItem('snakeAdmin',pr.data.is_admin?'1':'0');
        if(pr.data.data&&Object.keys(pr.data.data).length)applySave(pr.data.data);
        localStorage.setItem('snakeLastPush',JSON.stringify(collect()));sessionStorage.setItem('snakeSynced','1');
        history.replaceState(null,'',location.pathname+location.search);location.reload();},0);return;}
    if(s&&localStorage.getItem('snakeUid')===s.user.id)localStorage.setItem('snakeToken',s.access_token);if(ev==='SIGNED_OUT'&&token()){clearSession();refreshAcct();}});

  if(sb&&token()&&uid())sb.from('profiles').select('is_admin').eq('id',uid()).single().then(r=>{if(r.data){const was=admin();localStorage.setItem('snakeAdmin',r.data.is_admin?'1':'0');if(was!==admin())location.reload();}});
  let authMode='login';
  function setAuthMode(m){authMode=m;$('tabLogin').classList.toggle('on',m==='login');$('tabSignup').classList.toggle('on',m==='signup');
    $('authForgot').hidden=m!=='login';$('authUser').hidden=m==='newpass';$('authPass').placeholder=m==='newpass'?'new password (6+ characters)':'password (6+ characters)';
    $('authTitle').textContent=m==='login'?'Log in':m==='newpass'?'Choose a new password':'Sign up';$('authGo').textContent=m==='login'?'Log in':m==='newpass'?'Save new password':'Create account';$('authErr').textContent='';
    $('authName').hidden=m!=='signup';
    $('authPass').autocomplete=m==='login'?'current-password':'new-password';
    $('authNote').textContent=m==='signup'?'Usernames are unique. Your current coins, skins and trophies move to the new account.':'Accounts save your coins, skins, hats and trophies online.';}
  $('tabLogin').onclick=()=>setAuthMode('login');$('tabSignup').onclick=()=>setAuthMode('signup');
  $('acctBtn').onclick=()=>{if(user()){renderProfile();openModal('profModal');}else{setAuthMode('login');$('authErr').textContent=sb?'':'Accounts are not configured yet (missing Supabase key in assets/sb.js).';openModal('authModal');}};
  async function submitAuth(){
    if(!sb){$('authErr').textContent='Accounts are not configured yet';return;}
    const email=$('authUser').value.trim(),password=$('authPass').value,username=$('authName').value.trim();
    $('authErr').textContent='…';
    try{
      let session;
      if(authMode==='newpass'){
        if(password.length<6){$('authErr').textContent='Password needs 6+ characters';return;}
        const u=await sb.auth.updateUser({password});
        if(u.error){$('authErr').textContent=u.error.message;return;}
        session=(await sb.auth.getSession()).data.session;
        if(!session){$('authErr').textContent='Link expired, ask for a new one';return;}
        window.SB_RECOVERY=false;history.replaceState(null,'',location.pathname+location.search);
      }else
      if(authMode==='signup'){
        if(!/^[A-Za-z0-9_]{3,16}$/.test(username)){$('authErr').textContent='Username: 3-16 letters, numbers or _';return;}
        const av=await sb.rpc('username_available',{name:username});
        if(av.error){$('authErr').textContent=av.error.message;return;}
        if(!av.data){$('authErr').textContent='That username is taken';return;}
        const r=await sb.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname,data:{username,save:collect()}}});
        if(r.error){$('authErr').textContent=r.error.message;return;}
        if(!r.data.session){$('authErr').textContent='Check your email to confirm the account, then log in.';return;}
        session=r.data.session;
      }else{
        const r=await sb.auth.signInWithPassword({email,password});
        if(r.error){$('authErr').textContent=r.error.message;return;}
        session=r.data.session;
      }
      const pr=await sb.from('profiles').select('username,data,is_admin,updated_at').eq('id',session.user.id).single();
      if(pr.error){$('authErr').textContent=pr.error.message;return;}
      localStorage.setItem('snakeToken',session.access_token);localStorage.setItem('snakeUser',pr.data.username);localStorage.setItem('snakeUid',session.user.id);localStorage.setItem('snakeAdmin',pr.data.is_admin?'1':'0');localStorage.setItem('snakeSyncedAt',pr.data.updated_at);
      if(authMode!=='signup'&&pr.data.data&&Object.keys(pr.data.data).length)applySave(pr.data.data);
      localStorage.setItem('snakeLastPush',JSON.stringify(collect()));
      sessionStorage.setItem('snakeSynced','1');
      location.reload();
    }catch(e){$('authErr').textContent='Could not reach Supabase';}
  }
  $('authGo').onclick=submitAuth;
  window.openNewPass=()=>{setAuthMode('newpass');$('authPass').autocomplete='new-password';openModal('authModal');};
  $('authForgot').onclick=async()=>{
    const email=$('authUser').value.trim();
    if(!sb){$('authErr').textContent='Accounts are not configured yet';return;}
    if(!/^\S+@\S+\.\S+$/.test(email)){$('authErr').textContent='Type your email above first, then press Forgot password';return;}
    $('authErr').textContent='…';
    const r=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});
    $('authErr').textContent=r.error?r.error.message:'Check your email for a reset link.';
  };
  [$('authUser'),$('authPass'),$('authName')].forEach(i=>i.addEventListener('keydown',e=>{if(e.key==='Enter')submitAuth();}));
  async function logout(){
    try{if(sb)await sb.auth.signOut();}catch(e){}
    clearSession();localStorage.removeItem('snakeAdminSticky');KEYS.forEach(k=>localStorage.removeItem(k));location.reload();
  }
  $('profLogout').onclick=logout;
  // keep the account save in sync: push local changes quickly, flush when leaving, never overwrite unsynced local progress
  const pullServer=async()=>{ // the server copy changed elsewhere: it wins over this device's older local save
    const r=await sb.from('profiles').select('username,data,is_admin,updated_at').eq('id',uid()).single();
    if(r.error||!r.data)return false;
    localStorage.setItem('snakeUser',r.data.username);
    localStorage.setItem('snakeSyncedAt',r.data.updated_at);localStorage.setItem('snakeAdmin',r.data.is_admin?'1':'0');
    if(r.data.data&&Object.keys(r.data.data).length)applySave(r.data.data);
    localStorage.setItem('snakeLastPush',JSON.stringify(collect()));sessionStorage.setItem('snakeSynced','1');
    location.reload();return true;
  };
  const pushNow=async()=>{
    if(!sb||!token()||!uid())return;
    const cur=JSON.stringify(collect()),seen=localStorage.getItem('snakeSyncedAt');
    try{
      let q=sb.from('profiles').update({data:collect()}).eq('id',uid());
      if(seen)q=q.eq('updated_at',seen);
      const r=await q.select('updated_at');
      if(r.error){if(r.status===401){clearSession();refreshAcct();toast('Session expired · log in again');}return;}
      if(!r.data||!r.data.length){await pullServer();return;} // version mismatch: someone else saved first
      localStorage.setItem('snakeSyncedAt',r.data[0].updated_at);localStorage.setItem('snakeLastPush',cur);
    }catch(e){}
  };
  window.pushSave=pushNow;
  (async function sync(){
    if(!sb||!token())return;
    const v=await sb.from('profiles').select('updated_at,username').eq('id',uid()).single();
    if(v.data&&v.data.username!==user()){localStorage.setItem('snakeUser',v.data.username);refreshAcct();}
    if(v.error&&v.status===401){clearSession();refreshAcct();return;}
    if(v.data&&localStorage.getItem('snakeSyncedAt')!==v.data.updated_at){if(await pullServer())return;}
    else if(localStorage.getItem('snakeLastPush')!==JSON.stringify(collect()))await pushNow();
    sessionStorage.setItem('snakeSynced','1');
    setInterval(()=>{if(localStorage.getItem('snakeLastPush')!==JSON.stringify(collect()))pushNow();},2000);
    addEventListener('pagehide',()=>{if(localStorage.getItem('snakeLastPush')!==JSON.stringify(collect()))pushNow();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pushNow();});
  })();

  // ---------- trophies ----------
  const ACHS=[
    {id:'bite',name:'First Bite',desc:'Eat a fruit',stat:'fruits',goal:1,rw:{title:'Hatchling'}},
    {id:'veg20',name:'Eat Your Greens',desc:'Eat 20 veggies',stat:'veggies',goal:20,rw:{title:'Greenhorn'}},
    {id:'fruit100',name:'Fruit Fanatic',desc:'Eat 100 fruits',stat:'fruits',goal:100,rw:{skin:'sunset',color:'#6fe07a'}},
    {id:'len25',name:'Long Boi',desc:'Reach length 25',stat:'maxLen',goal:25,rw:{title:'Long Boi',color:'#4aa3ff'}},
    {id:'len50',name:'Mega Snake',desc:'Reach length 50',stat:'maxLen',goal:50,rw:{skin:'dragon',title:'Dragonborn'}},
    {id:'kill1',name:'First Blood',desc:'Make another snake crash',stat:'kills',goal:1,rw:{title:'Hunter'}},
    {id:'kill10',name:'Predator',desc:'10 snake kills',stat:'kills',goal:10,rw:{skin:'obsidian',color:'#ff7a85'}},
    {id:'kill50',name:'Apex Predator',desc:'50 snake kills',stat:'kills',goal:50,rw:{title:'Apex',eyes:'star'}},
    {id:'games5',name:'Regular',desc:'Finish 5 games or rounds',stat:'games',goal:5,rw:{title:'Regular'}},
    {id:'win1',name:'Champion',desc:'Finish a round in 1st place',stat:'wins',goal:1,rw:{title:'Champion',color:'#ffd60a'}},
    {id:'win3',name:'Three-peat',desc:'Win 3 rounds',stat:'wins',goal:3,rw:{skin:'aurora',neck:'laurel'}},
    {id:'win10',name:'Legend',desc:'Win 10 rounds',stat:'wins',goal:10,rw:{title:'Legend',color:'#c07bff',tail:'sparkler'}},
    {id:'pu20',name:'Power Hungry',desc:'Pick up 20 power-ups',stat:'power',goal:20,rw:{title:'Powered Up'}},
    {id:'hats3',name:'Hat Trick',desc:'Own 3 hats',stat:'hats',goal:3,rw:{title:'Hat Trick'}},
    {id:'rich',name:'Moneybags',desc:'Hold 500 coins',stat:'coinsNow',goal:500,rw:{title:'Moneybags',color:'#ffd23f'}},
  ];
  const parse=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d;}catch(e){return d;}};
  let stats=Object.assign({fruits:0,veggies:0,kills:0,deaths:0,games:0,wins:0,maxLen:3,power:0,bestScore:0},parse('snakeStats',{}));
  let got=parse('snakeAch',{});
  const saveStats=()=>{localStorage.setItem('snakeStats',JSON.stringify(stats));localStorage.setItem('snakeAch',JSON.stringify(got));};
  const val=a=>a.stat==='hats'?ownedHats.length:a.stat==='coinsNow'?coins:(stats[a.stat]||0);
  function grant(a){
    got[a.id]=Date.now();const rw=a.rw,parts=[];
    if(rw.title)parts.push('title '+rw.title);
    if(rw.color)parts.push('name colour');
    if(rw.skin){if(!owned.includes(rw.skin))owned.push(rw.skin);parts.push('skin '+SKINS[rw.skin].name);save();}
    ['eyes','neck','tail'].forEach(sl=>{if(rw[sl]){const k=sl+':'+rw[sl];if(!acc.owned.includes(k))acc.owned.push(k);parts.push(ACC[sl][rw[sl]].name);saveAcc();}});
    toast('🏆 '+a.name+' · unlocked '+parts.join(', '));document.getElementById('toast').style.color='#ffd60a';sfx('hat');
  }
  function check(){
    let any=false;
    ACHS.forEach(a=>{if(!got[a.id]&&val(a)>=a.goal){grant(a);any=true;}});
    saveStats();return any;
  }
  window.Stats={add(k,n){stats[k]=(stats[k]||0)+(n===undefined?1:n);check();},max(k,v){if(v>(stats[k]||0)){stats[k]=v;check();}},get:()=>stats,check};
  hooks.eat=(mode,kind,s,len)=>{if(s.pu)Stats.add('power');else if(s.pts>0)Stats.add('fruits');else if(s.pts<0)Stats.add('veggies');Stats.max('maxLen',len);};
  hooks.die=(mode,score)=>{Stats.add('deaths');Stats.add('games');Stats.max('bestScore',score);};
  setInterval(check,4000); // coins / hats thresholds

  const titles=()=>(admin()?['ADMIN']:[]).concat(ACHS.filter(a=>got[a.id]&&a.rw.title).map(a=>a.rw.title));
  const colors=()=>['#ffeaf2'].concat(admin()?['#00ff41']:[]).concat(ACHS.filter(a=>got[a.id]&&a.rw.color).map(a=>a.rw.color));
  const rewardText=a=>Object.entries(a.rw).map(([k,v])=>k==='title'?'Title: '+v:k==='color'?'Name colour':k==='skin'?'Skin: '+SKINS[v].name:(ACC[k]&&ACC[k][v]?ACC[k][v].name:v)).join(' · ');
  function renderAch(){
    const b=$('achBody');b.innerHTML='';
    ACHS.forEach(a=>{
      const v=got[a.id]?a.goal:Math.min(a.goal,val(a)),d=document.createElement('div');d.className='ach'+(got[a.id]?' done':'');
      d.innerHTML='<b>'+(got[a.id]?'🏆 ':'')+a.name+'</b><span>'+a.desc+'</span><div class="bar"><i style="width:'+(v/a.goal*100)+'%"></i></div><span>'+(got[a.id]?'UNLOCKED':v+' / '+a.goal)+'</span><span class="rw">Reward: '+rewardText(a)+'</span>';
      b.appendChild(d);
    });
  }
  $('achBtn').onclick=()=>{check();renderAch();openModal('achModal');};

  // ---------- profile: title + name colour ----------
  window.Profile={title:()=>localStorage.getItem('snakeTitle')||(admin()?'ADMIN':''),color:()=>localStorage.getItem('snakeNameColor')||(admin()?'#00ff41':'#ffeaf2')};
  function renderProfile(){
    const b=$('profBody');b.innerHTML='';
    const h=document.createElement('div');h.innerHTML='<b style="font-size:16px;color:'+Profile.color()+'">'+(user()||'Guest')+'</b> <span style="opacity:.8">'+Profile.title()+'</span>';b.appendChild(h);
    const st=document.createElement('div');st.style.fontSize='12px';st.textContent='Fruits '+stats.fruits+' · Kills '+stats.kills+' · Wins '+stats.wins+' · Longest '+stats.maxLen;b.appendChild(st);
    const tl=document.createElement('div');tl.className='tabs';
    const none=document.createElement('button');none.className='btn'+(!Profile.title()?' on':'');none.textContent='No title';none.onclick=()=>{localStorage.setItem('snakeTitle','');renderProfile();};tl.appendChild(none);
    titles().forEach(t=>{const bt=document.createElement('button');bt.className='btn'+(Profile.title()===t?' on':'');bt.textContent=t;bt.onclick=()=>{localStorage.setItem('snakeTitle',t);renderProfile();};tl.appendChild(bt);});
    b.append('Title',tl);
    const cl=document.createElement('div');cl.className='tabs';
    colors().forEach(c=>{const bt=document.createElement('button');bt.className='btn'+(Profile.color()===c?' on':'');bt.style.color=c;bt.textContent='Name';bt.onclick=()=>{localStorage.setItem('snakeNameColor',c);renderProfile();};cl.appendChild(bt);});
    b.append('Name colour',cl);
  }
  // ---------- admin terminal (matrix look) ----------
  const adm=$('adminModal'),rain=$('rain'),rg=rain.getContext('2d');let rainT=0;
  function startRain(){
    const panel=$('adminPanel');rain.width=panel.clientWidth;rain.height=panel.clientHeight;
    const cols=Math.ceil(rain.width/14),drops=Array.from({length:cols},()=>Math.random()*rain.height/14);
    clearInterval(rainT);
    rainT=setInterval(()=>{
      if(adm.hidden){clearInterval(rainT);return;}
      rg.fillStyle='rgba(0,0,0,.14)';rg.fillRect(0,0,rain.width,rain.height);
      rg.font='bold 14px "Courier New",monospace';
      for(let i=0;i<cols;i++){
        rg.fillStyle=Math.random()<.08?'#caffd6':'#00ff41';
        rg.fillText(Math.random()<.5?'0':'1',i*14,drops[i]*14);
        if(drops[i]*14>rain.height&&Math.random()>.96)drops[i]=0;drops[i]+=1;
      }
    },60);
  }
  function openAdmin(){loadUsers();$('adminInfo').textContent='root@duskcoil:~$ logged in as '+(user()||'?')+' · coins '+coins;openModal('adminModal');startRain();}
  $('adminBtn').onclick=openAdmin;$('adminClose').onclick=closeModals;
  $('adCoins').onclick=()=>{coins+=1000;save();$('coins').textContent=fmtN(coins);$('adminInfo').textContent='+1,000 coins · total '+coins;};
  $('adCoins2').onclick=()=>{coins+=10000;save();$('coins').textContent=fmtN(coins);$('adminInfo').textContent='+10,000 coins · total '+coins;};
  $('adCosm').onclick=()=>{setTimeout(()=>pushNow(),50);Object.keys(SKINS).forEach(k=>{if(!owned.includes(k))owned.push(k);});Object.keys(HATS).forEach(k=>{if(!ownedHats.includes(k))ownedHats.push(k);});
    ['eyes','neck','tail'].forEach(sl=>Object.keys(ACC[sl]).forEach(id=>{const k=sl+':'+id;if(!acc.owned.includes(k))acc.owned.push(k);}));save();saveHats();saveAcc();$('adminInfo').textContent='all skins, hats and clothing unlocked';};
  $('adAch').onclick=()=>{ACHS.forEach(a=>{if(!got[a.id])grant(a);});saveStats();pushNow();$('adminInfo').textContent='all '+ACHS.length+' trophies unlocked';};
  $('adCreator').onclick=()=>{creatorUnlock();$('adminInfo').textContent='creator set equipped';};
  // ----- more admin tools -----
  const adm$=t=>{$('adminInfo').textContent=t;};
  function grantAdminItems(){
    ['glitch','root'].forEach(k=>{if(SKINS[k]&&!owned.includes(k))owned.push(k);});
    if(HATS.adminhalo&&!ownedHats.includes('adminhalo'))ownedHats.push('adminhalo');
    [['eyes','visor'],['neck','cable'],['tail','antenna']].forEach(([sl,id])=>{if(ACC[sl]&&ACC[sl][id]){const k=sl+':'+id;if(!acc.owned.includes(k))acc.owned.push(k);}});
    save();saveHats();saveAcc();
  }
  $('adCoins3').onclick=()=>{coins+=1000000;save();$('coins').textContent=fmtN(coins);adm$('+1,000,000 coins · total '+coins);};
  $('adItems').onclick=()=>{grantAdminItems();adm$('admin items unlocked: Glitch + Root skins, Admin Halo, Visor, Data Cable, Antenna');};
  $('adReset').onclick=()=>{got={};stats=Object.assign({fruits:0,veggies:0,kills:0,deaths:0,games:0,wins:0,maxLen:3,power:0,bestScore:0});saveStats();adm$('trophies and stats reset');};
  $('adGod').onclick=()=>{godMode=!godMode;window.mpSetGod&&mpSetGod(godMode);$('adGod').textContent='God mode: '+(godMode?'ON':'OFF');adm$(godMode?'god mode on (solo + bot practice): walls and bodies cannot hurt you':'god mode off');};
  // the in-game cheats work in Single Player and in Bot Practice (not in online rooms, where other players share the match)
  const inBots=()=>screenMode==='mp'&&window.mpInBots&&mpInBots();
  const solo=()=>screenMode==='single';
  const noGame=()=>adm$(screenMode==='mp'?'not available in online rooms':'start Single Player or Bot Practice first');
  $('adGrow').onclick=()=>{if(inBots()&&mpAdmin('grow'))adm$('+20 length (bot practice)');else if(solo()){grow+=20;adm$('+20 length queued');}else noGame();};
  $('adStock').onclick=()=>{if(inBots()&&mpAdmin('stock'))adm$('every power-up stocked x9 (bot practice)');else if(solo()){INV_KINDS.forEach(k=>inv[k]=9);updateInv();adm$('every power-up stocked x9');}else noGame();};
  $('adVeg').onclick=()=>{if(inBots()&&mpAdmin('veg'))adm$('veggies cleared (bot practice)');else if(solo()){foods=foods.filter(f=>SPR[f.kind].pts>=0);adm$('veggies cleared');}else noGame();};
  $('adShield').onclick=()=>{if(inBots()&&mpAdmin('shield'))adm$('30 second shield (bot practice)');else if(solo()){shield=Math.min(9,shield+3);adm$('+3 shields');}else noGame();};
  $('adScore').onclick=()=>{if(inBots()&&mpAdmin('score'))adm$('+1,000 score (bot practice)');else if(solo()){score+=1000;update();adm$('+1,000 score');}else noGame();};
  // any top-bar button pauses a running Single Player or Bot Practice game
  document.addEventListener('click',e=>{
    if(!e.target.closest||!e.target.closest('#topbar button'))return;
    if(screenMode==='single'&&state==='playing')state='paused';
    else if(inBots()&&window.mpPause)mpPause();
  },true);
  const rpc=async(fn,args)=>{const r=await sb.rpc(fn,args||{});return r.error?{ok:false,j:{error:r.error.message}}:{ok:true,j:{data:r.data}};};
  async function loadUsers(){
    const sel=$('gUser');sel.innerHTML='';
    const r=await rpc('admin_list_users');
    if(!r.ok){adm$(r.j.error||'could not load users');return;}
    (r.j.data||[]).forEach(u=>{const o=document.createElement('option');o.value=u;o.textContent=u+(u===user()?' (you)':'');sel.appendChild(o);});
  }
  function fillItems(){
    const t=$('gType').value,sel=$('gItem');sel.innerHTML='';
    const src=t==='skin'?SKINS:t==='hat'?HATS:ACC[t];
    Object.entries(src).forEach(([id,it])=>{const o=document.createElement('option');o.value=id;o.textContent=it.name;sel.appendChild(o);});
  }
  addEventListener('load',()=>{const v=$('gItem').value;fillItems();if(v)$('gItem').value=v;}); // pack items are added by a later script
  const giveSelf=(type,id)=>{try{const gr=JSON.parse(localStorage.getItem('snakeAdminGrants')||'{}');(gr[type]=gr[type]||[]);if(!gr[type].includes(id))gr[type].push(id);localStorage.setItem('snakeAdminGrants',JSON.stringify(gr));}catch(e){}if(type==='skin'){if(!owned.includes(id))owned.push(id);}else if(type==='hat'){if(!ownedHats.includes(id))ownedHats.push(id);}else{const k=type+':'+id;if(!acc.owned.includes(k))acc.owned.push(k);}};
  const saveAllOwned=()=>{save();saveHats();saveAcc();if(window.pushSave)pushSave();if(window.renderShop)try{renderShop();}catch(e){}};
  $('gSelfItem').onclick=()=>{giveSelf($('gType').value,$('gItem').value);saveAllOwned();adm$('✅ '+$('gItem').selectedOptions[0].textContent+' is yours');};
  $('gAll').onclick=()=>{let n=0;Object.keys(SKINS).forEach(i=>{giveSelf('skin',i);n++;});Object.keys(HATS).forEach(i=>{giveSelf('hat',i);n++;});
    Object.keys(ACC).forEach(t=>Object.keys(ACC[t]).forEach(i=>{giveSelf(t,i);n++;}));saveAllOwned();adm$('✅ unlocked everything ('+n+' items): skins, hats, eyewear, neck, tail');};
  $('gType').onchange=fillItems;fillItems();$('gRefresh').onclick=loadUsers;
  // amounts take plain numbers, commas, or k / m / b / t / qa suffixes: 5000000, 5,000,000, 5m, 2.5b
  const parseAmt=t=>{const m=String(t||'').toLowerCase().replace(/[,\s_]/g,'').match(/^(\d*\.?\d+)(k|m|b|t|qa|qi|sx|sp|oc|no|dc)?$/);if(!m)return 0;
    const mul={k:1e3,m:1e6,b:1e9,t:1e12,qa:1e15,qi:1e18,sx:1e21,sp:1e24,oc:1e27,no:1e30,dc:1e33}[m[2]]||1;return Math.min(1e36,Math.floor(parseFloat(m[1])*mul));};
  $('gSelf').onclick=()=>{const n=parseAmt($('gCoins').value);if(!(n>0)){adm$('enter an amount like 5000000, 5m or 2.5b');return;}
    coins+=n;save();$('coins').textContent=fmtN(coins);adm$('+'+fmtN(n)+' coins to you · total '+fmtN(coins));if(window.Stats)Stats.max('coinsMax',coins);};
  $('gSendCoins').onclick=async()=>{let n=parseAmt($('gCoins').value);if(!(n>0)){adm$('enter an amount like 5000000, 5m or 2.5b');return;}
    if(n>9e18){n=9e18;adm$('gifts to others cap at 9qi; sending that');}
    const r=await rpc('admin_gift',{to_name:$('gUser').value,coins:n});adm$(r.ok?'🎁 sent '+fmtN(n)+' coins to '+r.j.data:(/out of range/i.test(r.j.error||'')?'database still has the old 32-bit coin column: run supabase/migrations/20261229020000_gift_any_amount.sql in the Supabase SQL editor':(r.j.error||'failed')));};
  $('gSendItem').onclick=async()=>{const r=await rpc('admin_gift',{to_name:$('gUser').value,item:{type:$('gType').value,id:$('gItem').value}});
    adm$(r.ok?'🎁 sent '+$('gItem').selectedOptions[0].textContent+' to '+r.j.data:(r.j.error||'failed'));};
  $('aSend').onclick=async()=>{const t=$('aMsg').value.trim();if(!t){adm$('type a message first');return;}const r=await rpc('admin_announce',{msg:t});adm$(r.ok?'📣 announced to everyone in online rooms':(r.j.error||'failed'));if(r.ok)$('aMsg').value='';};
  $('aSkip').onclick=async()=>{const r=await rpc('admin_skip_round');adm$(r.ok?'⏭ round skip sent to online rooms':(r.j.error||'failed'));};
  // gifts sent to me by an admin
  async function checkGifts(){
    if(!sb||!token())return;
    try{
      const r=await sb.rpc('claim_gifts');if(r.error||!r.data||!r.data.length)return;
      const j={gifts:r.data.map(g=>({from:g.from_name,coins:g.coins,item:g.item}))};
      const lines=[];
      j.gifts.forEach(g=>{
        const bits=[];
        if(g.coins){const gc=Number(g.coins)||0;coins+=gc;bits.push('+'+fmtN(gc)+' coins');}
        if(g.item){const it=g.item;
          if(it.type==='skin'&&SKINS[it.id]){if(!owned.includes(it.id))owned.push(it.id);bits.push(SKINS[it.id].name+' skin');}
          else if(it.type==='hat'&&HATS[it.id]){if(!ownedHats.includes(it.id))ownedHats.push(it.id);bits.push(HATS[it.id].name);}
          else if(ACC[it.type]&&ACC[it.type][it.id]){const k=it.type+':'+it.id;if(!acc.owned.includes(k))acc.owned.push(k);bits.push(ACC[it.type][it.id].name);}}
        lines.push(g.from+' sent you '+bits.join(' + '));
      });
      save();saveHats();saveAcc();$('coins').textContent=fmtN(coins);
      toast('🎁 '+lines.join(' · '));document.getElementById('toast').style.color='#ffd60a';sfx('hat');
      pushNow();
    }catch(e){}
  }
  setTimeout(checkGifts,1500);setInterval(checkGifts,15000);
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!adm.hidden)closeModals();});
  if(admin())grantAdminItems();
  if(admin()&&(!ownedHats.includes('creator')||!acc.owned.includes('eyes:creator')))creatorUnlock();
  check();
  show('title');
})();
