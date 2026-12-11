/* COILFALL extra content: skins, clothing and hats. Loaded after the main script. */
(function(){
  // ---------- skins ----------
  const cyc=(arr)=>(i)=>arr[i%arr.length];
  Object.assign(SKINS,{
    mint:  {name:'Mint',       price:35,o:'#0f4a36',base:'#6fe0b0',alt:'#4ac897',head:'#9ff0cb'},
    rose:  {name:'Rose',       price:45,o:'#6a2f3d',base:'#ffb3c1',alt:'#e89aa9',head:'#ffd0da'},
    lemon: {name:'Lemon',      price:35,o:'#6b5a00',base:'#fff176',alt:'#ffe033',head:'#fff9b0'},
    camo:  {name:'Camo',       price:55,o:'#1c2412',anim:(i)=>['#5b7a3a','#8a6a3a','#3a4a28'][i%3]},
    cotton:{name:'Cotton Candy',price:70,o:'#4a3a6a',anim:(i)=>i===0?'#ffd6f5':i%2?'#9fd8ff':'#ffb3e6'},
    toxic: {name:'Toxic',      price:65,o:'#241040',anim:(i)=>i===0?'#c8ff4a':i%2?'#8a3fd0':'#7dff4a'},
    storm: {name:'Storm',      price:80,o:'#14182a',anim:(i,t)=>hsl(215+Math.sin(t/500-i*.5)*12,28,38+Math.sin(t/300-i)*12+(i===0?12:0))},
    neon:  {name:'Neon',       price:90,o:'#0a0020',anim:(i,t)=>i%2?hsl(180,100,52+Math.sin(t/200)*6):hsl(320,100,58+Math.sin(t/200+2)*6)},
    // earned through trophies
    sunset:  {name:'Sunset',   price:0,hidden:true,o:'#4a1020',anim:(i,t)=>hsl(((350+((i*9)%60))+Math.sin(t/700)*8)%360,95,58)},
    obsidian:{name:'Obsidian', price:0,hidden:true,o:'#000000',base:'#1a1625',alt:'#2a2040',head:'#4a3a7a'},
    aurora:  {name:'Aurora',   price:0,hidden:true,o:'#06142a',anim:(i,t)=>hsl(150+Math.sin(t/600-i*.4)*95,80,52+(i===0?10:0))},
    dragon:  {name:'Dragon',   price:0,hidden:true,o:'#4a0a0a',base:'#c1121f',alt:'#ffb703',head:'#ff6b35'},
  });

  // ---------- clothing ----------
  const R2=RC;
  const band=(colFn,tailCol)=>(g,x,y,ldx,ldy)=>{
    const hz=ldx!==0,ac=(hz?ldx>0:ldy>0)?9:2;
    const Rb=(al,across,len,wid,c)=>{g.fillStyle=c;hz?g.fillRect(x+across,y+al,wid,len):g.fillRect(x+al,y+across,len,wid);};
    for(let k=0;k<8;k++)Rb(k*2,ac,2,5,colFn(k));
    Rb(0,ac,16,1,'#1a0a2a');Rb(0,ac+4,16,1,'#1a0a2a');
    Rb(16,ac+1,4,3,tailCol);Rb(16,ac,4,1,'#1a0a2a');Rb(16,ac+4,4,1,'#1a0a2a');
  };
  Object.assign(ACC.eyes,{
    heart:{name:'Heart Shades',price:40,draw:specs('#ff5fa2','#ff5fa2','#7a1a4d','#ffd0e8','#ffd0e8')},
    goggles:{name:'Ski Goggles',price:45,draw:specs('#ffb020','#ffb020','#3a2a1a','#fff3c0','#fff3c0')},
    patch:{name:'Pirate Patch',price:35,draw:(g,x,y,dx,dy)=>{const[a,b]=EYE_POS(dx,dy);bridge(g,x,y,a,b,dx,'#222');lens(g,x,y,b[0],b[1],'#111','#000','#444');}},
    star:{name:'Star Shades',price:0,hidden:true,draw:specs('#ffd60a','#ffd60a','#6b4a00','#ffffff','#ffffff')},
  });
  Object.assign(ACC.neck,{
    bandana:{name:'Red Bandana',price:30,draw:band(k=>k%3===1?'#ffffff':'#c0392b','#c0392b')},
    lei:{name:'Flower Lei',price:40,draw:(g,x,y)=>{const R=R2(g,x,y);
      R(2,6,12,2,'#2e9a3a');[[1,5,'#ff5fa2'],[5,3,'#ffd60a'],[9,3,'#ffffff'],[12,5,'#ff8a1a'],[4,9,'#ffd60a'],[9,9,'#ff5fa2']].forEach(([a,b,c])=>{R(a,b,3,3,c);R(a+1,b+1,1,1,'#fff3a0');});}},
    tie:{name:'Long Tie',price:35,draw:(g,x,y)=>{const R=R2(g,x,y);
      R(7,3,2,2,'#7a1a1a');R(6,5,4,7,'#7a1a1a');R(7,12,2,2,'#7a1a1a');R(7,5,2,7,'#c0392b');R(7,6,1,5,'#e8685a');R(7,8,2,1,'#ffffff');}},
    laurel:{name:'Laurel Wreath',price:0,hidden:true,draw:(g,x,y)=>{const R=R2(g,x,y);
      [[2,5],[3,7],[4,9],[5,11],[13,5],[12,7],[11,9],[10,11]].forEach(([a,b])=>{R(a,b,2,3,'#1f6a28');R(a,b,1,2,'#6fd36f');});R(7,12,2,2,'#ffd60a');}},
  });
  Object.assign(ACC.tail,{
    propeller:{name:'Propeller',price:35,draw:(g,x,y,ldx,ldy,t)=>{const R=R2(g,x,y);
      R(7,4,2,9,'#8a96a8');R(6,3,4,2,'#e63946');
      if((t/70|0)%2)R(0,5,16,2,'#ffd60a');else R(5,5,6,2,'#ffd60a');R(7,4,2,3,'#c8d0dc');}},
    rocket:{name:'Rocket Booster',price:55,draw:(g,x,y,ldx,ldy,t)=>{const R=R2(g,x,y),h=3+((t/80|0)%3);
      R(4,2,8,9,'#3a4252');R(5,3,6,7,'#8a96a8');R(5,3,6,2,'#c8d0dc');R(6,11,4,2,'#3a4252');R(5,13,6,h,'#ff7a00');R(6,13,4,Math.max(1,h-1),'#ffe066');}},
    wand:{name:'Star Wand',price:40,draw:(g,x,y,ldx,ldy,t)=>{const R=R2(g,x,y);
      R(7,7,2,9,'#6b3d1a');R(7,7,1,9,'#8a5a2b');R(7,1,2,7,'#ffd60a');R(4,3,8,3,'#ffd60a');R(7,3,2,3,'#fff3a0');
      if((t/150|0)%2){R(2,1,1,1,'#fff');R(13,6,1,1,'#fff');}else{R(12,1,1,1,'#fff');R(3,7,1,1,'#fff');}}},
    sparkler:{name:'Sparkler',price:0,hidden:true,draw:(g,x,y,ldx,ldy,t)=>{
      for(let k=0;k<8;k++){const a=k*.785+t/400,l=4+((t/60+k*3)%4);g.fillStyle=k%2?'#ffffff':'#ffd60a';g.fillRect(x+8+Math.cos(a)*l|0,y+8+Math.sin(a)*l|0,2,2);}
      g.fillStyle='#ffffff';g.fillRect(x+7,y+7,2,2);}},
  });
  // saved worn items could now include hidden ones: shop filters handle it

  // ---------- hats ----------
  const W=['#9aa0b8','#d0d5e8','#f4f6ff','#ffffff'];
  Object.assign(HATS,{
    chef:{name:'Chef Hat',lift:16,rarity:'common',perk:'+5% score',mods:{score:1.05},draw:g=>{
      HP(g,union(ball(5.5,7,3.8,3.8),ball(10.5,7,3.8,3.8),ball(8,4.8,3.8,4)),W,'#4a4f68');
      HP(g,(x,y)=>(x>=5&&x<=14&&y>=10&&y<=15)?clamp(.7-(x-5)*.05):null,W,'#4a4f68');HR(g,6,13,8,1,'#c0c8e0');}},
    pirate:{name:'Pirate Hat',lift:16,rarity:'uncommon',perk:'+10% coins',mods:{coin:1.10},draw:g=>{
      const K=['#050508','#1a1a24','#32323f','#5a5a6a'];
      HP(g,union(ball(10,13.2,9.4,3.2),ball(10,8.4,6.4,5)),K,'#000');
      HR(g,9,8,2,2,'#f4f4f4');HR(g,8,10,1,1,'#f4f4f4');HR(g,11,10,1,1,'#f4f4f4');HR(g,9,10,2,1,'#f4f4f4');HR(g,2,13,16,1,'#ffd60a');}},
    viking:{name:'Viking Helm',lift:16,rarity:'rare',perk:'+10% power-up spawns',mods:{puRate:1.10},draw:g=>{
      const M=['#4a5060','#8a93a5','#c0c8d8','#eef2fa'];
      HP(g,(x,y)=>y<=14?ball(10,13,6.8,7.2)(x,y):null,M,'#2a2f3c');HR(g,3,12,14,2,'#8a5a2b');HR(g,3,12,14,1,'#c08a4a');
      HR(g,2,6,2,6,'#f4f0e0');HR(g,1,4,2,3,'#f4f0e0');HR(g,0,3,2,2,'#fffbe8');
      HR(g,16,6,2,6,'#f4f0e0');HR(g,17,4,2,3,'#f4f0e0');HR(g,18,3,2,2,'#fffbe8');}},
  });

  // ================= round 2: more skins, clothing and admin-only items =================
  Object.assign(SKINS,{
    ember:   {name:'Ember',       price:75,o:'#3a0a00',anim:(i,t)=>hsl(15+Math.sin(t/220-i*.8)*12,90,38+Math.sin(t/160-i)*10)},
    frost:   {name:'Frostbite',   price:75,o:'#143a5a',anim:(i,t)=>hsl(195+Math.sin(t/500-i*.5)*10,80,68+Math.sin(t/300-i)*8)},
    sakura:  {name:'Sakura',      price:55,o:'#7a2f4a',base:'#ffc2d6',alt:'#fff0f5',head:'#ff9ec0'},
    jade:    {name:'Jade',        price:60,o:'#0a3a2a',base:'#1fbf8a',alt:'#139a6e',head:'#5ff0bd'},
    copper:  {name:'Copper',      price:65,o:'#4a2208',base:'#c97a3a',alt:'#a85f28',head:'#e8a060'},
    midnight:{name:'Midnight',    price:90,o:'#05051a',anim:(i,t)=>i===0?'#8a8aff':hsl(235,60,18+Math.sin(t/400-i*.6)*8)},
    // admin only
    glitch:  {name:'Glitch',      price:0,creator:true,o:'#000000',anim:(i,t)=>{const g=((t/90|0)+i*3)%7;return g===0?'#ff00aa':g===1?'#00ffee':g===2?'#101010':hsl(135,100,i%2?30:42);}},
    root:    {name:'Root',        price:0,creator:true,o:'#00ff41',base:'#003b14',alt:'#00561c',head:'#00a82c'},
  });
  const Y=['#6a4a14','#b8862a','#e8c060','#fff0b0'],RD=['#6e0d1b','#b3202f','#e63946','#ff8a94'];
  Object.assign(HATS,{
    beanie:{name:'Beanie',lift:16,rarity:'common',perk:'+5% coins',mods:{coin:1.05},draw:g=>{
      HP(g,(x,y)=>y<=12?ball(10,12,6.6,7.6)(x,y):null,['#1f4a8a','#3a7ad6','#6aa8ff','#c8e0ff'],'#0d2a55');
      HP(g,(x,y)=>(x>=3&&x<=16&&y>=12&&y<=15)?clamp(.7-(x-3)*.03):null,['#5a2a8a','#8a4fd0','#c0a0ff'],'#2a1050');
      HP(g,ball(10,2.8,2.7,2.7),['#999','#ddd','#ffffff'],'#555');}},
    sombrero:{name:'Sombrero',lift:16,rarity:'uncommon',perk:'+10% score',mods:{score:1.10},draw:g=>{
      HP(g,ball(10,14.4,9.7,3.3),Y,'#5a3a10');
      HP(g,(x,y)=>(y>=3&&y<=14&&Math.abs(x+.5-10)<=(y-3)*.38+1.6)?clamp(.6-(x+.5-10)*.05):null,Y,'#5a3a10');
      HR(g,6,10,8,2,'#c0392b');HR(g,6,10,8,1,'#ff6b78');[2,5,14,17].forEach(x=>HR(g,x,16,1,2,'#c0392b'));}},
    santa:{name:'Santa Hat',lift:16,rarity:'rare',perk:'+10% power-up time',mods:{pu:1.10},draw:g=>{
      HP(g,(x,y)=>(y>=3&&y<=15&&Math.abs(x+.5-(10+(y<9?(9-y)*.5:0)))<=(y-3)*.55+.6)?clamp(.6-(x-10)*.03):null,RD,'#3e0610');
      HP(g,(x,y)=>(y>=13&&y<=16&&x>=1&&x<=18)?clamp(.8-(y-13)*.1):null,['#9aa0b8','#d0d5e8','#f4f6ff','#ffffff'],'#4a4f68');
      HP(g,ball(13,3.4,2.5,2.5),['#9aa0b8','#d0d5e8','#ffffff'],'#4a4f68');}},
    adminhalo:{name:'Admin Halo',lift:9,rarity:'creator',perk:'+50% coins',mods:{coin:1.5},draw:g=>{
      HP(g,(x,y)=>{const d=Math.pow((x+.5-10)/7.4,2)+Math.pow((y+.5-4.2)/2.7,2);return(d<=1&&d>=.42)?clamp(.55-(y-4)*.12):null;},['#003b14','#00a82c','#00ff41','#caffd6'],null);
      mdigit(g,3,0,'1','#00ff41');mdigit(g,8,0,'0','#00c030');mdigit(g,13,0,'1','#00ff41');}},
  });
  Object.assign(ACC.eyes,{
    swirl:{name:'Hypno Specs',price:45,draw:(g,x,y,dx,dy,t)=>{const[a,b]=EYE_POS(dx,dy);
      [a,b].forEach((c,n)=>{lens(g,x,y,c[0],c[1],'#ffffff','#222222',null);const o=[[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]][((t/100|0)+n*4)%8];px(g,x+c[0]+o[0],y+c[1]+o[1],'#d62839');px(g,x+c[0],y+c[1],'#222');});
      bridge(g,x,y,a,b,dx,'#222222');}},
    cat:{name:'Cat-Eye Glasses',price:50,draw:specs('#ffd0e8','#ffd0e8','#7a1a4d','#ffffff','#ffffff')},
    visor:{name:'Scanner Visor',price:0,creator:true,draw:(g,x,y,dx,dy,t)=>{const[a,b]=EYE_POS(dx,dy);
      const x0=Math.min(a[0],b[0])-2,y0=Math.min(a[1],b[1])-2,w=Math.abs(a[0]-b[0])+5,h=Math.abs(a[1]-b[1])+5,R=RC(g,x,y);
      R(x0,y0,w,h,'#00ff41');R(x0+1,y0+1,w-2,h-2,'#000000');
      if(w>=h)R(x0+1+((t/70|0)%(w-2)),y0+1,1,h-2,'#00ff41');else R(x0+1,y0+1+((t/70|0)%(h-2)),w-2,1,'#00ff41');}},
  });
  Object.assign(ACC.neck,{
    cape:{name:'Red Cape',price:45,draw:band(k=>k%4<2?'#c0392b':'#8f1a28','#c0392b')},
    pearls:{name:'Pearl Necklace',price:55,draw:(g,x,y)=>{const R=R2(g,x,y);
      [[1,6],[3,8],[6,9],[9,9],[12,8],[14,6]].forEach(([a,b])=>{R(a,b,3,3,'#e8e8f0');R(a,b,1,1,'#ffffff');R(a+2,b+2,1,1,'#b8b8c8');});}},
    cable:{name:'Data Cable',price:0,creator:true,draw:(g,x,y,ldx,ldy,t)=>{const R=R2(g,x,y);
      for(let i=1;i<15;i++)R(i,7+Math.round(Math.sin(i*.6+t/200)*1.5),1,1,'#00ff41');
      R(6,9,4,4,'#00ff41');R(7,10,2,2,'#000');if((t/150|0)%2)R(7,10,1,1,'#00ff41');}},
  });
  Object.assign(ACC.tail,{
    flag:{name:'Little Flag',price:30,draw:(g,x,y,ldx,ldy,t)=>{const R=R2(g,x,y),w=((t/180|0)%2)?6:5;
      R(7,2,1,13,'#6b3d1a');R(8,3,w,4,'#d62839');R(8,5,w,1,'#ffffff');R(8,3,w,1,'#ff6b78');}},
    balloon:{name:'Balloon',price:35,draw:(g,x,y,ldx,ldy,t)=>{const R=R2(g,x,y),b=Math.round(Math.sin(t/300)*1);
      R(8,8+b,1,7-b,'#aaaaaa');R(4,0+b,8,7,'#ff5fa2');R(3,1+b,10,5,'#ff5fa2');R(5,1+b,2,2,'#ffc0dc');R(7,7+b,2,1,'#c43a80');}},
    antenna:{name:'Antenna',price:0,creator:true,draw:(g,x,y,ldx,ldy,t)=>{const R=R2(g,x,y),on=(t/300|0)%2;
      R(7,6,2,8,'#8a96a8');R(6,3,4,3,on?'#00ff41':'#003b14');if(on){R(4,2,1,5,'#00ff41');R(11,2,1,5,'#00ff41');}}},
  });
})();
