(() => {
  "use strict";
  const RUNTIME = "https://cdn.babylonjs.com/babylon.js";
  const LOADERS = "https://cdn.babylonjs.com/loaders/babylonjs.loaders.min.js";
  let runtimePromise = null, loaderPromise = null, engine = null, scene = null, canvas = null, activeRoot = null;
  let rig = null, creatureParts = null, quality = "low", mountToken = 0, tick = 0, currentSpecies = "", currentStage = 0, evolutionEffect = null;
  const $ = selector => document.querySelector(selector);
  const palettes = {
    Fire:["#d96532","#f5b45e","#8f3d2d","#f8dfad"], Water:["#318bc4","#9ce4ef","#245a87","#d8f7ff"],
    Nature:["#4b9b4e","#c3dc75","#28633b","#f4e6b0"], Earth:["#9b7048","#d9b77b","#5f4935","#eee0bd"],
    Air:["#a6d9d0","#edf8e9","#659eaa","#ffffff"], Electric:["#d7ad28","#fff08a","#6a55b4","#fffbd1"],
    Ice:["#80bedb","#e5f8ff","#487eae","#ffffff"], Shadow:["#634b85","#a28ac1","#302443","#e6d7ff"],
    Light:["#e2c36d","#fff2b6","#a88b3f","#ffffff"], Arcane:["#a34fb8","#e4a2e8","#58316f","#f8d7ff"]
  };
  const lowTier = () => {
    const mem = Number(navigator.deviceMemory) || 0, cores = Number(navigator.hardwareConcurrency) || 2;
    const shortSide = Math.min(screen.width || innerWidth, screen.height || innerHeight);
    return (mem > 0 && mem <= 4) || cores <= 4 || shortSide < 390;
  };
  function script(src, kind) {
    if (kind === "runtime" && window.BABYLON) return Promise.resolve();
    if (kind === "loaders" && window.BABYLON?.GLTFFileLoader) return Promise.resolve();
    const existing = kind === "runtime" ? runtimePromise : loaderPromise;
    if (existing) return existing;
    const promise = new Promise((resolve, reject) => {
      const node = document.createElement("script");
      node.src = src; node.async = true;
      node.onload = () => { if (kind === "loaders" && !window.BABYLON?.GLTFFileLoader) reject(new Error("glTF loader did not register")); else resolve(); };
      node.onerror = () => reject(new Error("Unable to load 3D module"));
      document.head.appendChild(node);
    });
    if (kind === "runtime") runtimePromise = promise; else loaderPromise = promise;
    return promise;
  }
  function material(name, color, roughness = .8) {
    const m = new BABYLON.StandardMaterial(name, scene);
    m.diffuseColor = BABYLON.Color3.FromHexString(color);
    m.specularColor = new BABYLON.Color3(.12,.12,.12);
    m.roughness = roughness;
    return m;
  }
  function makeCreature(species, elementOverride, x = .25, z = -.55, facing = 0, stage = 1, appearance = {}) {
    const B = BABYLON, id=String(species||"").toLowerCase();
    const speciesData = window.MW?.getData?.()?.species?.[species];
    const element = elementOverride || speciesData?.el || "Fire";
    const colors = palettes[element] || palettes.Fire;
    const role = speciesData?.role || "striker";
    const form=speciesData?.form||"drake";
    const bird=form==="bird", aquatic=form==="aquatic", moth=form==="moth", deer=form==="deer";
    const golem=form==="golem", feline=form==="feline", plant=form==="plant";
    const spirit=form==="spirit", serpent=form==="serpent", bat=form==="bat", tank=role==="tank"||golem;

    const bodyMat=material("creature scales",colors[0],.48),bellyMat=material("creature belly",colors[1],.72);
    const darkMat=material("creature accents",colors[2],.6),hornMat=material("creature horns",colors[3],.4);
    const eyeMat=material("creature eyes","#fff9e8",.25),pupilMat=material("creature pupils","#211b27",.25);
    const wingMat=material("creature wings",colors[2],.7),glowMat=material("creature glow",colors[1],.3);
    const hue=Math.max(-30,Math.min(30,Number(appearance.hue)||0)),shiny=!!Number(appearance.shiny);
    if(hue!==0){
      const tint=hue>0?new B.Color3(.18,.78,1):new B.Color3(1,.28,.42),mix=Math.abs(hue)/30*.32;
      for(const mat of [bodyMat,bellyMat,darkMat,hornMat,wingMat,glowMat])mat.diffuseColor=B.Color3.Lerp(mat.diffuseColor,tint,mix);
    }
    if(shiny){
      bodyMat.specularColor=new B.Color3(.8,.8,.8);bodyMat.emissiveColor=bodyMat.diffuseColor.scale(.18);
      glowMat.emissiveColor=glowMat.diffuseColor.scale(.55);
    }
    const root=new B.TransformNode("creature root",scene);
    if(shiny){
      const aura=B.MeshBuilder.CreateTorus("rare skin shimmer",{diameter:2.55,thickness:.035,tessellation:quality==="low"?12:24},scene);
      aura.position.y=.12;aura.rotation.x=Math.PI/2;aura.material=glowMat;aura.parent=root;
    }
    root.position.set(x,0,z);root.rotation.y=facing;
    root.scaling.setAll(stage>=3?1.12:stage===2?1:.9);
    const sphere=(name,diameter,pos,scale,mat,parent=root)=>{
      const mesh=B.MeshBuilder.CreateSphere(name,{diameter,segments:quality==="low"?8:14},scene);
      mesh.position.copyFrom(pos);mesh.scaling.copyFrom(scale);mesh.material=mat;mesh.parent=parent;return mesh;
    };
    const cone=(name,height,diameter,pos,rot,mat,parent=root)=>{
      const mesh=B.MeshBuilder.CreateCylinder(name,{height,diameterTop:0,diameterBottom:diameter,tessellation:quality==="low"?6:9},scene);
      mesh.position.copyFrom(pos);mesh.rotation.copyFrom(rot);mesh.material=mat;mesh.parent=parent;return mesh;
    };
    const width=tank?1.2:bird?.78:serpent?.66:spirit?.9:role==="speedster"?.82:1;
    const torsoY=tank?.92:bird?1.05:1.02;
    const torso=sphere("torso",1.55,new B.Vector3(0,torsoY,0),new B.Vector3(width,tank?.88:serpent?.62:.78,bird?1.08:serpent?1.72:1.28),bodyMat);
    sphere("chest",.92,new B.Vector3(0,.94,-.63),new B.Vector3(tank?.92:.78,.82,.55),bellyMat);
    sphere("rump",.94,new B.Vector3(0,.91,.72),new B.Vector3(tank?1.02:.86,.78,.78),bodyMat);
    const neck=new B.TransformNode("neck pivot",scene);neck.position.set(0,1.27,-.78);neck.parent=root;
    sphere("neck",.76,new B.Vector3(0,.18,-.18),new B.Vector3(bird?.58:.7,bird?1:.8,.85),bodyMat,neck);
    const head=new B.TransformNode("head pivot",scene);head.position.set(0,1.58,-1.08);head.parent=root;
    sphere("head",.9,new B.Vector3(0,.12,-.2),new B.Vector3(bird?.82:.94,bird?.92:.8,1.05),bodyMat,head);
    if(bird){
      cone("beak",.48,.36,new B.Vector3(0,-.06,-.79),new B.Vector3(Math.PI/2,0,0),hornMat,head);
      if(id==="pyrovane"||id==="galeowl")for(let i=-1;i<=1;i++)cone("feather crest",.48,.16,new B.Vector3(i*.18,.62,.02),new B.Vector3(0,0,i*.2),glowMat,head);
    }else{
      sphere("muzzle",.54,new B.Vector3(0,-.08,-.62),new B.Vector3(.9,.58,.72),bellyMat,head);
    }
    for(const side of [-1,1]){
      if(!bird)sphere("nostril",.075,new B.Vector3(side*.18,-.02,-.91),new B.Vector3(1,.7,.55),darkMat,head);
      sphere("eye socket",.28,new B.Vector3(side*.34,.24,-.52),new B.Vector3(.9,1,.62),darkMat,head);
      sphere("eye",.19,new B.Vector3(side*.35,.25,-.56),new B.Vector3(.9,1,.65),eyeMat,head);
      sphere("pupil",.105,new B.Vector3(side*.36,.25,-.615),new B.Vector3(.8,1,.6),pupilMat,head);
      if(deer){
        cone("antler main",.9,.17,new B.Vector3(side*.3,.68,-.02),new B.Vector3(0,0,side*-.12),hornMat,head);
        if(quality!=="low")for(let j=0;j<2;j++)cone("antler tine",.42,.1,new B.Vector3(side*(.3+j*.08),.9+j*.17,-.02),new B.Vector3(0,0,side*(j?-.9:.85)),hornMat,head);
      }else if(!bird&&!moth&&role!=="mage")cone("horn",.42,.2,new B.Vector3(side*.3,.57,-.08),new B.Vector3(0,0,side*-.24),hornMat,head);
      if(feline)sphere("ear",.28,new B.Vector3(side*.48,.54,.02),new B.Vector3(.55,1.4,.55),darkMat,head);
      if(moth)cone("antenna",.48,.09,new B.Vector3(side*.2,.62,-.02),new B.Vector3(0,0,side*.42),hornMat,head);
    }
    if(aquatic){
      for(let i=0;i<3;i++){
        const fin=sphere("dorsal fin",.55,new B.Vector3(0,.52+i*.05,.2+i*.42),new B.Vector3(.16,.95,.65),glowMat);
        fin.rotation.x=.22;
      }
      for(const side of [-1,1]){
        const fin=sphere("side fin",.62,new B.Vector3(side*.76,.88,.12),new B.Vector3(.12,.8,.95),glowMat);
        fin.rotation.z=side*.42;
      }
      if(id==="bubbleback"){
        const shell=sphere("bubbleback shell",1.25,new B.Vector3(0,1.52,.28),new B.Vector3(1.08,.58,1.05),darkMat);
        shell.rotation.x=-.12;
        if(quality!=="low")for(let i=-1;i<=1;i++)sphere("shell plate",.34,new B.Vector3(i*.36,1.85,.28),new B.Vector3(1,.25,1),hornMat);
      }
    }
    if(golem){
      for(const side of [-1,1]){
        const plate=sphere("stone shoulder plate",.72,new B.Vector3(side*.82,1.48,-.18),new B.Vector3(.68,.55,.72),darkMat);
        plate.rotation.z=side*.24;
        if(quality!=="low")sphere("stone rune",.2,new B.Vector3(side*1.02,1.52,-.55),new B.Vector3(.35,.35,.18),glowMat);
      }
    }
    if(plant){
      for(let i=0;i<5;i++){
        const leaf=sphere("living leaf",.72,new B.Vector3(Math.cos(i*Math.PI*2/5)*.58,1.48,Math.sin(i*Math.PI*2/5)*.58),new B.Vector3(.25,1.05,.18),glowMat);
        leaf.rotation.z=Math.cos(i*Math.PI*2/5)*.62;
      }
      sphere("seed core",.42,new B.Vector3(0,1.52,-.3),new B.Vector3(.72,.85,.65),hornMat);
    }
    if(spirit){
      const halo=B.MeshBuilder.CreateTorus("spirit halo",{diameter:1.45,thickness:.075,tessellation:quality==="low"?12:24},scene);
      halo.position.set(0,2.25,.05);halo.material=glowMat;halo.parent=root;
      for(let i=0;i<3;i++)sphere("spirit mote",.16,new B.Vector3(Math.cos(i*2.1)*.85,1.35+i*.28,Math.sin(i*2.1)*.7),new B.Vector3(1,1,1),glowMat);
    }
    if(serpent){
      for(let i=0;i<3;i++){
        const ridge=cone("serpent crest",.42,.2,new B.Vector3(0,1.55,.12+i*.35),new B.Vector3(0,0,Math.PI),hornMat);
        ridge.rotation.x=Math.PI/2;
      }
    }
    if(bat){
      for(const side of [-1,1])for(let i=0;i<3;i++)cone("bat wing claw",.34,.1,new B.Vector3(side*(1.15+i*.16),1.28,-.1+i*.25),new B.Vector3(0,0,side*.8),hornMat);
    }
    const tail=[];
    let parent=root;
    for(let i=0;i<(quality==="low"?2:3);i++){
      const pivot=new B.TransformNode("tail joint "+i,scene);
      pivot.position.set(0,i===0?.91:0,i===0?1.05:.57);pivot.parent=parent;
      const seg=B.MeshBuilder.CreateCylinder("tail segment "+i,{height:.78,diameterTop:.12-i*.025,diameterBottom:.3-i*.055,tessellation:8},scene);
      seg.rotation.x=Math.PI/2;seg.position.z=.38;seg.material=i===2?darkMat:bodyMat;seg.parent=pivot;
      tail.push(pivot);parent=pivot;
    }
    if(aquatic){
      const fluke=sphere("tail fluke",.7,new B.Vector3(0,0,.82),new B.Vector3(1.8,.16,.72),glowMat,parent);
      fluke.rotation.y=Math.PI/2;
    }else sphere("tail tip",.3,new B.Vector3(0,0,.72),new B.Vector3(.55,.5,1.35),darkMat,parent);
    const wings=[];
    for(const side of [-1,1]){
      const pivot=new B.TransformNode("wing pivot",scene);pivot.position.set(side*(moth?.72:.63),moth?1.45:1.35,.02);pivot.parent=root;
      const span=moth?1.18:bird||bat?.9:.95;
      const membrane=sphere("wing membrane",1,new B.Vector3(side*span*.5,0,-.08),new B.Vector3(span,.12,moth?1.02:.68),wingMat,pivot);
      membrane.rotation.z=side*-.18;
      const tip=sphere("wing tip",.62,new B.Vector3(side*span,.03,.18),new B.Vector3(.9,.1,.55),wingMat,pivot);
      tip.rotation.z=side*-.38;
      if(quality!=="low")for(let j=0;j<(moth?4:3);j++){
        const rib=B.MeshBuilder.CreateCylinder("wing rib",{height:.72+j*.08,diameter:.04,tessellation:5},scene);
        rib.position.set(side*(.45+j*.24),.035,-.32+j*.22);rib.rotation.z=side*(Math.PI/2-.25-j*.2);rib.material=hornMat;rib.parent=pivot;
      }
      wings.push(pivot);
    }
    const legs=[];
    for(const side of [-1,1])for(const legZ of [-.58,.72]){
      const pivot=new B.TransformNode("leg pivot",scene);pivot.position.set(side*(tank?.68:.56),tank?.72:.77,legZ);pivot.parent=root;
      sphere("thigh",tank?.56:.48,new B.Vector3(0,-.18,0),new B.Vector3(.72,tank?1.12:1,.85),bodyMat,pivot);
      sphere("foot",.34,new B.Vector3(0,-.43,-.06),new B.Vector3(tank?1.35:1.15,.55,1.2),darkMat,pivot);
      if(quality!=="low")for(let c=-1;c<=1;c++)cone("claw",.16,.085,new B.Vector3(c*.105,-.46,-.22),new B.Vector3(Math.PI/2,0,0),hornMat,pivot);
      legs.push(pivot);
    }
    const shadow=B.MeshBuilder.CreateDisc("creature contact shadow",{radius:tank?1.08:.9,tessellation:16},scene);
    shadow.rotation.x=Math.PI/2;shadow.position.set(x,.045,z);shadow.scaling.x=tank?1.35:1.2;
    shadow.material=material("creature shadow","#52634c");
    return {root,head,neck,torso,tail,wings,legs,bodyMat,bellyMat,darkMat,wingMat,shadow,element,role,species:id,bird,aquatic,moth,deer,tank};
  }
  function animateCreature(parts,time,phase=0) {
    if(!parts)return;
    const {bird,aquatic,moth,deer,tank,role}=parts;
    parts.root.position.y=(tank?.018:.035)+Math.sin(time*(tank?1.35:2.05)+phase)*(tank?.025:.055);
    parts.torso.scaling.y=(tank?.88:.78)*(1+Math.sin(time*1.8+phase)*.018);
    parts.head.rotation.y=Math.sin(time*(deer?.82:1.15)+phase)*.11;
    parts.head.rotation.x=Math.sin(time*(deer?1.2:1.7)+phase)*(deer?.07:.035);
    parts.neck.rotation.x=Math.sin(time*1.4+phase)*(deer?.06:.035);
    const flap=moth||bat?5.4:bird?2.5:tank?1.8:3.25;
    const amplitude=moth||bat?.42:bird?.2:tank?.1:.28;
    parts.wings[0].rotation.x=-.12+Math.sin(time*flap+phase)*amplitude;
    parts.wings[1].rotation.x=.12-Math.sin(time*flap+phase)*amplitude;
    parts.wings[0].rotation.z=-.18+Math.sin(time*flap+phase)*amplitude*.58;
    parts.wings[1].rotation.z=.18-Math.sin(time*flap+phase)*amplitude*.58;
    parts.tail.forEach((joint,i)=>{
      const wave=aquatic?1.9:role==="speedster"?2.05:1.45;
      joint.rotation.y=Math.sin(time*wave-i*.55+phase)*((aquatic?.2:.12)+i*(aquatic?.07:.045));
    });
    parts.legs.forEach((leg,i)=>{
      const stride=role==="speedster"?.11:tank?.025:.045;
      leg.rotation.x=Math.sin(time*(role==="speedster"?3:2.05)+i*Math.PI/2+phase)*stride;
    });
  }
  function buildBattle(root) {
    const B=BABYLON, battle=window.MW?.getBattle?.();
    const player=battle?.player?.[battle?.active?.player||0], enemy=battle?.enemy?.[battle?.active?.enemy||0];
    if(!player||!enemy)throw new Error("Battle participants are not ready");
    const low=quality==="low";
    engine=new B.Engine(canvas,!low,{preserveDrawingBuffer:false,stencil:false,powerPreference:"high-performance"});
    engine.setHardwareScalingLevel(low?1.6:quality==="balanced"?1.25:1);
    scene=new B.Scene(engine);scene.clearColor=new B.Color4(.12,.17,.28,1);
    const camera=new B.ArcRotateCamera("battle camera",-Math.PI/2,1.12,13,new B.Vector3(0,1,0),scene);
    camera.lowerRadiusLimit=10;camera.upperRadiusLimit=16;camera.lowerBetaLimit=.82;camera.upperBetaLimit=1.35;camera.panningSensibility=0;camera.attachControl(canvas,true);
    const hemi=new B.HemisphericLight("arena ambient",new B.Vector3(0,1,0),scene);hemi.intensity=.82;
    const key=new B.DirectionalLight("arena key",new B.Vector3(-.4,-1,.25),scene);key.position=new B.Vector3(5,12,-5);key.intensity=1.25;
    const floorMat=material("arena floor","#39465d"),trimMat=material("arena trim","#c69b54"),innerMat=material("arena sand","#8d9b86"),crystalMat=material("arena crystal","#4a9dc4",.35);
    const base=B.MeshBuilder.CreateCylinder("battle arena base",{diameter:13,height:.55,tessellation:low?32:64},scene);base.position.y=-.3;base.material=floorMat;
    const floor=B.MeshBuilder.CreateDisc("battle arena floor",{radius:6.15,tessellation:low?32:64},scene);floor.rotation.x=Math.PI/2;floor.position.y=-.015;floor.material=innerMat;
    const ring=B.MeshBuilder.CreateTorus("arena golden boundary",{diameter:11.8,thickness:.16,tessellation:low?24:48},scene);ring.position.y=.04;ring.material=trimMat;
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2,x=Math.cos(a)*5.25,z=Math.sin(a)*5.25;
      const pillar=B.MeshBuilder.CreateCylinder("arena beacon",{height:1.4,diameter:.42,tessellation:8},scene);
      pillar.position.set(x,.7,z);pillar.material=crystalMat;
      if(!low){const glow=new B.PointLight("arena beacon light "+i,new B.Vector3(x,1.1,z),scene);glow.diffuse=new B.Color3(.25,.65,.9);glow.intensity=.35;glow.range=4;}
    }
    const playerRig=makeCreature(player.sp||player.species_id||"emberpup",player.el||player.element||"Fire",-2.15,0,-Math.PI/2,player.stage||1,player);
    const enemyRig=makeCreature(enemy.sp||enemy.species_id||"bubbleback",enemy.el||enemy.element||"Water",2.15,0,Math.PI/2,enemy.stage||1,enemy);
    const hud=document.createElement("div");hud.className="mw-battle-status";hud.dataset.mwBattleStatus="1";root.appendChild(hud);
    const updateHud=()=>{
      const state=window.MW?.getBattle?.(),p=state?.player?.[state?.active?.player||0],e=state?.enemy?.[state?.active?.enemy||0];
      if(p&&e)hud.textContent=p.name+" "+p.hp+"/"+p.maxhp+"  ⚔  "+e.name+" "+e.hp+"/"+e.maxhp;
    };
    updateHud();
    const effectMat=material("battle projectile","#f3c76a",.28);
    effectMat.emissiveColor=new B.Color3(.95,.42,.12);
    const projectile=B.MeshBuilder.CreateSphere("battle projectile",{diameter:.42,segments:low?8:12},scene);
    projectile.material=effectMat;projectile.isVisible=false;
    const impactMat=material("battle impact","#fff0a0",.25);
    impactMat.emissiveColor=new B.Color3(.9,.68,.22);
    const impact=B.MeshBuilder.CreateTorus("battle impact ring",{diameter:1.05,thickness:.1,tessellation:low?12:24},scene);
    impact.material=impactMat;impact.rotation.x=Math.PI/2;impact.isVisible=false;
    const meta={battleRigs:[playerRig,enemyRig],updateHud,lastLogSignature:(()=>{const log=window.MW?.getBattleLog?.()||[];return log.length+":"+JSON.stringify(log[log.length-1]||null);})(),effect:null};
    meta.trigger=(entry)=>{
      const from=entry?.who==="p"?new B.Vector3(-2.15,1.35,0):new B.Vector3(2.15,1.35,0);
      const to=entry?.who==="p"?new B.Vector3(2.15,.85,0):new B.Vector3(-2.15,.85,0);
      const actor=entry?.who==="p"?playerRig:enemyRig;
      const element=entry?.el||actor.element;
      const color=palettes[element]||palettes.Fire;
      effectMat.diffuseColor=B.Color3.FromHexString(color[1]);
      effectMat.emissiveColor=B.Color3.FromHexString(color[0]);
      projectile.position.copyFrom(from);projectile.isVisible=!!entry?.dmg;
      impact.position.copyFrom(to);impact.position.y=.08;impact.isVisible=false;
      const move=String(entry?.move||"").toLowerCase();
      const motion=actor.bird?"swoop":actor.aquatic?"surge":actor.moth?"flutter":actor.deer?"vine":actor.tank?"guard":actor.role==="speedster"?"dash":actor.role==="mage"?"cast":"strike";
      meta.effect={from,to,elapsed:0,duration:.52,actor,originX:actor.root.position.x,originY:actor.root.position.y,originRot:actor.root.rotation.z,baseScale:actor.root.scaling.x,motion,move};
      if(entry?.heal){impactMat.diffuseColor=new B.Color3(.35,.95,.58);impactMat.emissiveColor=new B.Color3(.15,.8,.38);impact.position.copyFrom(from);impact.position.y=.08;impact.isVisible=true;}
    };
    scene.metadata=meta;
    engine.runRenderLoop(()=>{
      if(!scene?.activeCamera)return;
      const dt=Math.min(engine.getDeltaTime()/1000,.05);tick+=dt;
      animateCreature(playerRig,tick,0);animateCreature(enemyRig,tick,1.7);
      const fx=meta.effect;
      if(fx){
        fx.elapsed+=dt;const t=Math.min(1,fx.elapsed/fx.duration),smooth=t*t*(3-2*t);
        projectile.position=B.Vector3.Lerp(fx.from,fx.to,smooth);
        projectile.scaling.setAll(.55+Math.sin(t*Math.PI)*.7);
        const direction=fx.actor===playerRig?1:-1, pulse=Math.sin(t*Math.PI);
        fx.actor.root.position.x=fx.originX+direction*pulse*(fx.motion==="dash"?.82:fx.motion==="swoop"?.62:.38);
        fx.actor.root.position.y=fx.originY+(fx.motion==="swoop"?.48:fx.motion==="surge"?.2:0)*pulse;
        fx.actor.root.rotation.z=fx.motion==="swoop"?direction*pulse*.42:fx.motion==="guard"?pulse*.08:fx.motion==="strike"?-direction*pulse*.16:0;
        if(fx.motion==="surge")fx.actor.tail.forEach((joint,i)=>joint.rotation.y+=Math.sin(t*Math.PI*3+i)*.16);
        if(fx.motion==="flutter")fx.actor.wings.forEach((wing,i)=>wing.rotation.x+=(i?1:-1)*pulse*.32);
        if(fx.motion==="guard")fx.actor.root.scaling.setAll(1+pulse*.08);
        impact.position.copyFrom(fx.to);impact.position.y=.08;impact.scaling.setAll(.35+t*1.25);impact.isVisible=t>.72;
        if(t>=1){projectile.isVisible=false;impact.isVisible=false;fx.actor.root.position.x=fx.originX;fx.actor.root.position.y=fx.originY;fx.actor.root.rotation.z=fx.originRot;fx.actor.root.scaling.setAll(fx.baseScale);meta.effect=null;}
      }
      scene.render();
    });
    root.dataset.quality=quality;root.dataset.ready="true";
    window.addEventListener("resize",resizeHandler,{passive:true});
  }
  function buildHatch(root) {
    const B=BABYLON, low=quality==="low";
    engine=new B.Engine(canvas,!low,{preserveDrawingBuffer:false,stencil:false,powerPreference:"high-performance"});
    engine.setHardwareScalingLevel(low?1.6:quality==="balanced"?1.25:1);
    scene=new B.Scene(engine);scene.clearColor=new B.Color4(.16,.22,.34,1);
    const camera=new B.ArcRotateCamera("hatch camera",-Math.PI/2,1.08,8.6,new B.Vector3(0,1,0),scene);
    camera.lowerRadiusLimit=7;camera.upperRadiusLimit=11;camera.lowerBetaLimit=.78;camera.upperBetaLimit=1.3;camera.panningSensibility=0;camera.attachControl(canvas,true);
    const hemi=new B.HemisphericLight("hatch ambient",new B.Vector3(0,1,0),scene);hemi.intensity=.9;
    const key=new B.DirectionalLight("hatch key",new B.Vector3(-.35,-1,.25),scene);key.position=new B.Vector3(4,9,-5);key.intensity=1.15;
    const egg=window.MW?.getState?.()?.eggs?.[0],kind=egg?.egg_type||"mystery";
    const eggColors={common:["#d9c8a0","#fff0c5"],rare:["#4b9ed1","#bceeff"],epic:["#9560c8","#e4c2ff"],legendary:["#d69a35","#fff0a8"],mystery:["#8c9aab","#e9f1ff"]};
    const colors=eggColors[String(kind).toLowerCase()]||eggColors.mystery;
    const shell=material("hatch egg shell",colors[0],.35),glow=material("hatch inner light",colors[1],.3);
    const floorMat=material("hatch platform","#35465e"),gold=material("hatch gold trim","#d8ae58",.35);
    const platform=B.MeshBuilder.CreateCylinder("hatch dais",{diameter:5.6,height:.35,tessellation:low?32:64},scene);platform.position.y=-.15;platform.material=floorMat;
    const rim=B.MeshBuilder.CreateTorus("hatch dais rim",{diameter:5.15,thickness:.12,tessellation:low?24:48},scene);rim.position.y=.06;rim.material=gold;
    const pedestal=B.MeshBuilder.CreateCylinder("egg pedestal",{diameter:2.35,height:.38,tessellation:32},scene);pedestal.position.y=.22;pedestal.material=gold;
    const eggRoot=new B.TransformNode("hatch egg root",scene);eggRoot.position.y=1.18;
    const shellMesh=B.MeshBuilder.CreateSphere("mystery egg",{diameter:1.9,segments:low?12:24},scene);shellMesh.scaling.set(.78,1.12,.78);shellMesh.material=shell;shellMesh.parent=eggRoot;
    const seamPoints=[];for(let i=0;i<=32;i++){const a=i*Math.PI*2/32;seamPoints.push(new B.Vector3(Math.cos(a)*.72,.05+Math.sin(i*2.7)*.035,Math.sin(a)*.72));}
    const seam=B.MeshBuilder.CreateLines("egg crack seam",{points:seamPoints},scene);seam.color=B.Color3.FromHexString(colors[1]);seam.parent=eggRoot;
    const core=B.MeshBuilder.CreateSphere("egg inner glow",{diameter:.55,segments:12},scene);core.position.y=-.08;core.material=glow;core.parent=eggRoot;core.visibility=.32;
    const sparks=[];
    if(!low)for(let i=0;i<6;i++){const a=i*Math.PI/3,orb=B.MeshBuilder.CreateSphere("hatch mote",{diameter:.11,segments:8},scene);orb.position.set(Math.cos(a)*1.65,1.25+Math.sin(i*2)*.35,Math.sin(a)*1.65);orb.material=glow;sparks.push(orb);}
    const label=document.createElement("div");label.className="mw-hatch-status";label.dataset.mwHatchStatus="1";root.appendChild(label);
    const update=()=>{const current=window.MW?.getState?.()?.eggs?.[0];label.textContent=current?(current.egg_type+" · "+(current.ready_at<=window.MW.getTime()?"Ready to hatch":"Incubating")):"No egg incubating · Choose an egg below";};
    update();scene.metadata={eggRoot,core,sparks,update,eggId:egg?.id||null};
    scene.onPointerObservable.add(info=>{if(info.type===B.PointerEventTypes.POINTERPICK&&info.pickInfo?.hit&&info.pickInfo.pickedMesh===shellMesh){eggRoot.scaling.setAll(1.08);setTimeout(()=>{if(eggRoot)eggRoot.scaling.setAll(1);},180);}});
    engine.runRenderLoop(()=>{if(!scene?.activeCamera)return;tick+=Math.min(engine.getDeltaTime()/1000,.05);eggRoot.rotation.y=Math.sin(tick*.7)*.12;eggRoot.position.y=1.18+Math.sin(tick*1.8)*.075;core.visibility=.22+((Math.sin(tick*2.4)+1)*.18);sparks.forEach((orb,i)=>{orb.position.y=1.25+Math.sin(tick*1.5+i)*.3;});scene.render();});
    root.dataset.quality=quality;root.dataset.ready="true";window.addEventListener("resize",resizeHandler,{passive:true});
  }
  function buildIsland(root) {
    const B=BABYLON, low=quality==="low";
    engine=new B.Engine(canvas,!low,{preserveDrawingBuffer:false,stencil:false,powerPreference:"high-performance"});
    engine.setHardwareScalingLevel(low?1.6:quality==="balanced"?1.25:1);
    scene=new B.Scene(engine); scene.clearColor=new B.Color4(.48,.75,.88,1); scene.skipPointerMovePicking=true;
    const camera=new B.ArcRotateCamera("island camera",-Math.PI/2.1,1.05,13.5,new B.Vector3(0,.6,0),scene);
    camera.lowerRadiusLimit=9; camera.upperRadiusLimit=18; camera.lowerBetaLimit=.72; camera.upperBetaLimit=1.32;
    camera.panningSensibility=0; camera.wheelPrecision=55; camera.attachControl(canvas,true);
    const hemi=new B.HemisphericLight("sky light",new B.Vector3(0,1,0),scene);
    hemi.intensity=.82; hemi.groundColor=new B.Color3(.28,.25,.18);
    const sun=new B.DirectionalLight("sun",new B.Vector3(-.5,-1,.35),scene);
    sun.position=new B.Vector3(7,12,-6); sun.intensity=1.1;
    let shadows=null;
    if(!low){
      shadows=new B.ShadowGenerator(quality==="high"?1024:512,sun);
      shadows.useBlurExponentialShadowMap=true; shadows.blurKernel=quality==="high"?8:4; shadows.bias=.0005;
    }
    const sand=material("island sand","#b68a54"), grass=material("island grass","#6da64c"), leaf=material("tree leaves","#347a42"), trunk=material("tree wood","#79502e"), stone=material("shore stone","#8a9692"), roof=material("cottage roof","#b95f42"), wall=material("cottage walls","#ead6a5"), water=material("ocean water","#45a9c3",.3);
    const island=B.MeshBuilder.CreateCylinder("island base",{diameter:12,height:1.25,tessellation:low?32:64},scene);
    island.position.y=-.65; island.material=sand;
    const turf=B.MeshBuilder.CreateDisc("island grass top",{radius:5.88,tessellation:low?32:64},scene);
    turf.rotation.x=Math.PI/2; turf.position.y=.02; turf.material=grass;
    const ocean=B.MeshBuilder.CreateGround("ocean",{width:200,height:200,subdivisions:1},scene);
    ocean.position.y=-1.34; ocean.material=water;
    const path=B.MeshBuilder.CreateGround("island path",{width:1.15,height:6,subdivisions:1},scene);
    path.position.set(-1.05,.035,.3); path.rotation.y=-.42; path.material=sand;
    const shadowCasters=[];
    function tree(x,z,scale=1){
      const t=B.MeshBuilder.CreateCylinder("tree trunk",{height:1.15*scale,diameter:.25*scale,tessellation:7},scene);
      t.position.set(x,.55*scale,z); t.material=trunk;
      const crown=B.MeshBuilder.CreateSphere("tree crown",{diameter:1.45*scale,segments:low?7:10},scene);
      crown.position.set(x,1.45*scale,z); crown.scaling.y=.95; crown.material=leaf;
      if(shadows) shadowCasters.push(t,crown);
    }
    const treePositions=[[-4,-1,1],[-3.7,2,.8],[3.7,-2,.9],[4,1,1.05],[1.6,4,.75],[-1.8,4,.8]];
    (low?treePositions.slice(0,3):treePositions).forEach(p=>tree(...p));
    function house(x,z,scale=1){
      const base=B.MeshBuilder.CreateBox("island cottage",{width:1.7*scale,height:1.35*scale,depth:1.5*scale},scene);
      base.position.set(x,.72*scale,z); base.material=wall;
      const top=B.MeshBuilder.CreateCylinder("cottage roof",{height:1.25*scale,diameterTop:0,diameterBottom:2.15*scale,tessellation:4},scene);
      top.rotation.y=Math.PI/4; top.position.set(x,1.95*scale,z); top.material=roof;
      if(shadows) shadowCasters.push(base,top);
      const door=B.MeshBuilder.CreateBox("cottage door",{width:.38*scale,height:.75*scale,depth:.08},scene);
      door.position.set(x,.42*scale,z-.79*scale); door.material=trunk;
    }
    house(2.1,1.45,.85); house(-2.2,-2.05,.68);
    for(let i=0;i<(low?4:8);i++){
      const a=i*Math.PI*2/8,x=Math.cos(a)*4.8,z=Math.sin(a)*4.8;
      const rock=B.MeshBuilder.CreateSphere("shore rock",{diameter:.42+(i%3)*.12,segments:7},scene);
      rock.position.set(x,.08,z); rock.scaling.y=.55; rock.material=stone;
    }
    const monster=(window.MW?.getState?.()?.monsters||[])[0];
    const species=monster?.species_id||"starter-ember";
    creatureParts=makeCreature(species,monster?.el, .25,-.55,0,monster?.stage||1,monster||{}); rig=creatureParts;rig.hue=Number(monster?.hue||0);rig.shiny=Number(monster?.shiny||0);
    if(shadows){[island,turf,path,...shadowCasters].forEach(mesh=>{shadows.addShadowCaster(mesh);mesh.receiveShadows=true;});}
    const clouds=[];
    if(!low) for(let i=0;i<3;i++){
      const cloud=B.MeshBuilder.CreateSphere("distant cloud",{diameter:1.1,segments:7},scene);
      cloud.scaling.set(1.7,.35,.65); cloud.position.set(-5+i*4,5.1,-3+(i%2)*5); cloud.material=material("cloud "+i,"#f5fbff");
      clouds.push(cloud);
    }
    scene.onPointerObservable.add(info=>{
      if(info.type===B.PointerEventTypes.POINTERPICK && info.pickInfo?.hit){
        let node=info.pickInfo.pickedMesh;
        while(node && node!==scene){if(node===rig?.root){rig.root.scaling.setAll(1.08);setTimeout(()=>{if(rig?.root)rig.root.scaling.setAll(1);},180);break;}node=node.parent;}
      }
    });
    engine.runRenderLoop(()=>{
      if(!scene?.activeCamera)return;
      tick+=Math.min(engine.getDeltaTime()/1000,.05);
      if(rig)animateCreature(rig,tick,0);
      if(evolutionEffect){const fx=evolutionEffect;fx.elapsed+=Math.min(engine.getDeltaTime()/1000,.05);const t=Math.min(1,fx.elapsed/fx.duration),ease=1-Math.pow(1-t,3);fx.parts.root.scaling.setAll((fx.parts.tank?1.12:1)*(.12+ease*.88));fx.ring.scaling.setAll(.45+ease*1.8);fx.ring.position.y=.12+Math.sin(t*Math.PI)*.5;if(t>=1){fx.ring.dispose();evolutionEffect=null;}}
      clouds.forEach((cloud,i)=>cloud.position.x=-5+((tick*.18+i*4)%13));
      scene.render();
    });
    root.dataset.quality=quality; root.dataset.ready="true";
    window.addEventListener("resize",resizeHandler,{passive:true});
  }
  async function loadGlb(token){
    if(!window.MWAssets||!scene)return false;
    const manifest=await window.MWAssets.manifest();
    const bundle=manifest.bundles.find(x=>x.id==="creatures-pack-01");
    const asset=bundle?.assets?.find(x=>x.id==="starter-creature-glb"&&x.format==="glb");
    if(!asset)return false;
    await window.MWAssets.loadBundle(bundle.id);
    if(token!==mountToken||!scene)return false;
    await script(LOADERS,"loaders");
    const url=await window.MWAssets.assetUrl(bundle.id,asset.id);
    try{
      const imported=await BABYLON.SceneLoader.ImportMeshAsync("","",url,scene,undefined,".glb");
      if(token!==mountToken||!scene){imported.meshes.forEach(m=>m.dispose());return false;}
      const meshes=imported.meshes.filter(m=>m.getTotalVertices?.()>0);
      if(!meshes.length)throw new Error("GLB contains no renderable mesh");
      const holder=new BABYLON.TransformNode("authored creature model",scene);
      meshes.forEach(m=>{m.parent=holder;});
      holder.position.set(.25,0,-.55); holder.scaling.setAll(Number(asset.scale)>0?Number(asset.scale):1);
      if(rig)rig.root.setEnabled(false);
      (imported.animationGroups||[]).forEach(group=>group.start(true));
      creatureParts={...creatureParts,authored:holder,animationGroups:imported.animationGroups||[]};
      return true;
    }finally{URL.revokeObjectURL(url);}
  }
  function beginEvolutionReveal(parts){
    if(!parts?.root||!scene)return;
    evolutionEffect?.ring?.dispose();
    const ring=BABYLON.MeshBuilder.CreateTorus("evolution reveal ring",{diameter:2.4,thickness:.12,tessellation:quality==="low"?16:32},scene);
    ring.position.set(.25,.12,-.55);ring.rotation.x=Math.PI/2;
    const glow=material("evolution reveal glow","#f6d36d",.25);glow.emissiveColor=new BABYLON.Color3(.95,.65,.2);ring.material=glow;
    parts.root.scaling.setAll(.12);evolutionEffect={parts,ring,elapsed:0,duration:1.15};
  }
  function updateState(){
    const battleRoot=$("#mw-battle-scene");
    if(battleRoot&&scene?.metadata?.battleRigs){
      const log=window.MW?.getBattleLog?.()||[],meta=scene.metadata,last=log[log.length-1];
      const signature=log.length+":"+JSON.stringify(last||null);
      if(last&&signature!==meta.lastLogSignature){
        meta.trigger?.(last);
        meta.lastLogSignature=signature;
      }
      meta.updateHud?.();
      return;
    }
    const hatchRoot=$("#mw-hatch-scene");
    if(hatchRoot&&scene?.metadata?.hatchEgg){scene.metadata.update?.();return;}
    const root=$("#mw-scene");
    if(!root||!window.MW?.getState)return;
    const monsters=window.MW.getState()?.monsters||[];
    let label=root.querySelector("[data-mw-world-status]");
    if(!label){label=document.createElement("div");label.dataset.mwWorldStatus="1";label.className="mw-world-status";root.appendChild(label);}
    const first=monsters[0];
    const species=first?.species_id;
    label.textContent=first ? (window.MW.getData()?.species?.[species]?.en||species)+" · Lv "+first.level+" · "+monsters.length+" monsters" : "Your island is waiting for its first creature";
    const stage=first?.stage||1;
    if(first&&rig&&(species!==currentSpecies||stage!==currentStage||Number(first.hue||0)!==Number(rig.hue||0)||Number(first.shiny||0)!==Number(rig.shiny||0))){
      const oldRig=rig, evolved=stage>currentStage;
      oldRig.root?.dispose(false,true);
      oldRig.shadow?.dispose();
      rig=makeCreature(species,first.el,.25,-.55,0,stage,first);
      creatureParts=rig;currentSpecies=species;currentStage=stage;rig.hue=Number(first.hue||0);rig.shiny=Number(first.shiny||0);
      if(evolved)beginEvolutionReveal(rig);
    }
  }
  function dispose(){
    mountToken++;
    if(engine)engine.stopRenderLoop();
    scene?.dispose(); engine?.dispose();
    window.removeEventListener("resize",resizeHandler);
    const root=activeRoot;
    if(root){
      root.dataset.mounted="0";root.dataset.ready="";
      root.querySelector("canvas")?.remove();
      root.querySelector("[data-mw-loading]")?.classList.remove("mw-fade");
      root.classList.remove("mw-scene-ready","mw-scene-error");
    }
    activeRoot=null;engine=null;scene=null;canvas=null;rig=null;creatureParts=null;currentSpecies="";currentStage=0;evolutionEffect=null;
  }
  async function mount(){
    const root=$("#mw-scene")||$("#mw-battle-scene")||$("#mw-hatch-scene");
    if(!root)return;
    if(activeRoot===root&&root.dataset.mounted==="1")return;
    if(activeRoot&&activeRoot!==root)dispose();
    activeRoot=root;
    root.dataset.mounted="1";const token=++mountToken;
    quality=lowTier()?"low":((Number(navigator.deviceMemory)||0)>=8&&(Number(navigator.hardwareConcurrency)||0)>=8?"high":"balanced");
    canvas=document.createElement("canvas");canvas.className="mw-canvas";canvas.setAttribute("aria-label","3D island");
    root.appendChild(canvas);
    try{
      const loader=window.MWAssets;
      if(loader){
        status(root,"Preparing island assets…");
        try{await loader.loadBundle("starter-island");}catch(error){console.warn("Starter island assets skipped:",error);}
      }
      await script(RUNTIME,"runtime");
      if(token!==mountToken||($("#mw-scene")||$("#mw-battle-scene")||$("#mw-hatch-scene"))!==root)return;
      status(root,"Building your island…");
      if(root.id==="mw-battle-scene"){
        buildBattle(root);
      }else if(root.id==="mw-hatch-scene"){
        buildHatch(root);
        scene.metadata.hatchEgg=true;
      }else{
        buildIsland(root);
        currentSpecies=(window.MW?.getState?.()?.monsters||[])[0]?.species_id||"";currentStage=(window.MW?.getState?.()?.monsters||[])[0]?.stage||1;
        updateState();
        try{await loadGlb(token);}catch(error){console.warn("Optional authored GLB unavailable; procedural creature remains active:",error);}
      }
      if(token!==mountToken||($("#mw-scene")||$("#mw-battle-scene")||$("#mw-hatch-scene"))!==root)return;
      root.classList.add("mw-scene-ready");
      status(root,"Drag to rotate · Tap your creature");
      setTimeout(()=>{const node=root.querySelector("[data-mw-loading]");if(node)node.classList.add("mw-fade");},2400);
    }catch(error){
      console.error("MONSTER WORLD scene failed:",error);
      status(root,"3D scene could not start. Reopen the game when connected.");
      root.classList.add("mw-scene-error");
    }
  }
  document.addEventListener("mw:render",()=>{if($("#mw-scene")||$("#mw-battle-scene")||$("#mw-hatch-scene"))mount();else dispose();});
  document.addEventListener("mw:state",updateState);
  document.addEventListener("DOMContentLoaded",()=>{if($("#mw-scene")||$("#mw-battle-scene")||$("#mw-hatch-scene"))mount();});
  window.addEventListener("pagehide",dispose);
})();