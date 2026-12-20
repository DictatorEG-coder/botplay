(() => {
  "use strict";
  const CDN = "https://cdn.babylonjs.com/babylon.js";
  let loading = null, engine = null, scene = null, canvas = null, creature = null, wingL = null, wingR = null, tail = null, frame = 0, lastState = null, quality = "low", mountToken = 0;
  const $ = s => document.querySelector(s);
  const resizeHandler = () => engine?.resize();
  const status = (el, msg) => { const n = el?.querySelector("[data-mw-loading]"); if (n) n.textContent = msg; };
  function loadRuntime() {
    if (window.BABYLON) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = CDN; s.async = true;
      s.onload = () => window.BABYLON ? resolve() : reject(new Error("3D runtime unavailable"));
      s.onerror = () => reject(new Error("Could not load 3D runtime"));
      document.head.appendChild(s);
    });
    return loading;
  }
  const mat = (name, color, rough = 0.85) => {
    const m = new BABYLON.StandardMaterial(name, scene);
    m.diffuseColor = BABYLON.Color3.FromHexString(color);
    m.specularColor = new BABYLON.Color3(0.12, 0.12, 0.12);
    m.roughness = rough;
    return m;
  };
  function buildIsland(root) {
    const B = BABYLON;
    engine = new B.Engine(canvas, true, { preserveDrawingBuffer: false, stencil: true, powerPreference: "high-performance" });
    engine.setHardwareScalingLevel(Math.min(1.5, Math.max(1, (window.devicePixelRatio || 1) / 1.5)));
    scene = new B.Scene(engine);
    scene.clearColor = new B.Color4(0.48, 0.75, 0.88, 1);
    scene.skipPointerMovePicking = true;
    const camera = new B.ArcRotateCamera("mw-camera", -Math.PI / 2.1, 1.05, 13.5, new B.Vector3(0, 0.6, 0), scene);
    camera.lowerRadiusLimit = 9; camera.upperRadiusLimit = 18;
    camera.lowerBetaLimit = 0.72; camera.upperBetaLimit = 1.32;
    camera.panningSensibility = 0; camera.wheelPrecision = 55;
    camera.attachControl(canvas, true);
    const hemi = new B.HemisphericLight("mw-sky", new B.Vector3(0, 1, 0), scene);
    hemi.intensity = 0.82; hemi.groundColor = new B.Color3(0.28, 0.25, 0.18);
    const sun = new B.DirectionalLight("mw-sun", new B.Vector3(-0.5, -1, 0.35), scene);
    sun.position = new B.Vector3(7, 12, -6); sun.intensity = 1.15;
    const shadows = new B.ShadowGenerator(1024, sun);
    shadows.useBlurExponentialShadowMap = true;
    shadows.blurKernel = 12;
    shadows.bias = 0.0005;
    const sand = mat("warm island edge", "#b68a54"), grass = mat("lush grass", "#6da64c"), leaf = mat("leaf green", "#347a42"), trunk = mat("tree trunk", "#79502e"), stone = mat("stone", "#8a9692"), roof = mat("terracotta roof", "#b95f42"), wall = mat("warm plaster", "#ead6a5"), water = mat("lagoon", "#45a9c3", 0.3);
    const island = B.MeshBuilder.CreateCylinder("island base", { diameter: 12, height: 1.25, tessellation: 64 }, scene);
    island.position.y = -0.65; island.material = sand;
    const turf = B.MeshBuilder.CreateDisc("island turf", { radius: 5.88, tessellation: 64 }, scene);
    turf.rotation.x = Math.PI / 2; turf.position.y = 0.02; turf.material = grass;
    const sea = B.MeshBuilder.CreateGround("ocean", { width: 200, height: 200, subdivisions: 2 }, scene);
    sea.position.y = -1.34; sea.material = water;
    const path = B.MeshBuilder.CreateGround("winding path", { width: 1.15, height: 6, subdivisions: 1 }, scene);
    path.position.set(-1.05, 0.035, 0.3); path.rotation.y = -0.42; path.material = sand;
    function tree(x, z, scale = 1) {
      const t = B.MeshBuilder.CreateCylinder("tree trunk", { height: 1.15 * scale, diameter: 0.25 * scale, tessellation: 8 }, scene);
      t.position.set(x, 0.55 * scale, z); t.material = trunk;
      const crown = B.MeshBuilder.CreateSphere("tree crown", { diameter: 1.45 * scale, segments: 10 }, scene);
      crown.position.set(x, 1.45 * scale, z); crown.scaling.y = 0.95; crown.material = leaf;
    }
    const treePositions = [[-4,-1,1],[-3.7,2,.8],[3.7,-2,.9],[4,1,1.05],[1.6,4,.75],[-1.8,4,.8]];\n    (low ? treePositions.slice(0,4) : treePositions).forEach(p => tree(...p));
    function house(x, z, scale = 1) {
      const base = B.MeshBuilder.CreateBox("island cottage", { width: 1.7*scale, height: 1.35*scale, depth: 1.5*scale }, scene);
      base.position.set(x, 0.72*scale, z); base.material = wall;
      const r = B.MeshBuilder.CreateCylinder("cottage roof", { height: 1.25*scale, diameterTop: 0, diameterBottom: 2.15*scale, tessellation: 4 }, scene);
      r.rotation.y = Math.PI/4; r.position.set(x, 1.95*scale, z); r.material = roof;
      const door = B.MeshBuilder.CreateBox("cottage door", { width: .38*scale, height: .75*scale, depth: .08 }, scene);
      door.position.set(x, .42*scale, z-.79*scale); door.material = trunk;
    }
    house(2.1, 1.45, .85); house(-2.2, -2.05, .68);
    for (let i=0;i<(low?6:9);i++) {
      const a=i*Math.PI*2/9, x=Math.cos(a)*4.8, z=Math.sin(a)*4.8;
      const rock=B.MeshBuilder.CreateSphere("shore rock",{diameter:.42+((i%3)*.12),segments:8},scene);
      rock.position.set(x,.08,z); rock.scaling.y=.55; rock.material=stone;
    }
    // Original articulated ember-drake prototype. All parts are parented to pivots so the idle cycle reads as a creature, not floating primitives.
    const bodyMat=mat("ember scales","#d96532",.48), bellyMat=mat("warm under-scales","#f2bd78",.72), darkMat=mat("deep scale accents","#8f3d2d",.6), hornMat=mat("ivory horns","#f8dfad",.4), eyeMat=mat("bright eyes","#fff7dc",.25), pupilMat=mat("dark pupils","#241b22",.25), wingMat=mat("wing leather","#a94332",.72), clawMat=mat("claws","#e9d5b5",.45);
    const rootRig=new B.TransformNode("ember drake rig",scene); rootRig.position.set(.25,0,-.55);
    const makeSphere=(name,diameter,position,scaling,material,parent=rootRig)=>{
      const m=B.MeshBuilder.CreateSphere(name,{diameter,segments:16},scene);
      m.position.copyFrom(position);m.scaling.copyFrom(scaling);m.material=material;m.parent=parent;return m;
    };
    const makeCone=(name,height,diameter,position,rotation,material,parent=rootRig)=>{
      const m=B.MeshBuilder.CreateCylinder(name,{height,diameterTop:0,diameterBottom:diameter,tessellation:9},scene);
      m.position.copyFrom(position);m.rotation.copyFrom(rotation);m.material=material;m.parent=parent;return m;
    };
    const body=makeSphere("drake torso",1.55,new B.Vector3(0,1.02,0),new B.Vector3(1.02,.78,1.28),bodyMat);
    makeSphere("drake chest",.92,new B.Vector3(0,.94,-.63),new B.Vector3(.78,.82,.55),bellyMat);
    makeSphere("drake rump",.94,new B.Vector3(0,.91,.72),new B.Vector3(.86,.78,.78),bodyMat);
    const neck=new B.TransformNode("neck pivot",scene);neck.position.set(0,1.27,-.78);neck.parent=rootRig;
    const neckMesh=makeSphere("neck",.76,new B.Vector3(0,.18,-.18),new B.Vector3(.7,.8,.85),bodyMat,neck);
    const headPivot=new B.TransformNode("head pivot",scene);headPivot.position.set(0,1.58,-1.08);headPivot.parent=rootRig;
    makeSphere("drake head",.9,new B.Vector3(0,.12,-.2),new B.Vector3(.94,.8,1.05),bodyMat,headPivot);
    makeSphere("muzzle",.54,new B.Vector3(0,-.08,-.62),new B.Vector3(.9,.58,.72),bellyMat,headPivot);
    for(const side of [-1,1]){
      makeSphere("nostril",.075,new B.Vector3(side*.18,-.02,-.91),new B.Vector3(1,.7,.55),darkMat,headPivot);
      makeSphere("eye socket",.28,new B.Vector3(side*.34,.24,-.52),new B.Vector3(.9,1,.62),darkMat,headPivot);
      makeSphere("eye",.19,new B.Vector3(side*.35,.25,-.56),new B.Vector3(.9,1,.65),eyeMat,headPivot);
      makeSphere("pupil",.105,new B.Vector3(side*.36,.25,-.615),new B.Vector3(.8,1,.6),pupilMat,headPivot);
      makeCone("brow horn",.42,.2,new B.Vector3(side*.3,.57,-.08),new B.Vector3(0,0,side*-.24),hornMat,headPivot);
      makeCone("cheek spike",.28,.14,new B.Vector3(side*.43,-.02,.05),new B.Vector3(0,0,side*.8),hornMat,headPivot);
    }
    // Tail is a three-joint chain with tapered segments and a spade tip.
    const tailJoints=[];
    let tailParent=rootRig;
    for(let i=0;i<(low?1:3);i++){
      const pivot=new B.TransformNode("tail joint "+i,scene);
      pivot.position.set(0,i===0?.91:0,i===0?1.05:.57);pivot.parent=tailParent;
      const seg=B.MeshBuilder.CreateCylinder("tail segment "+i,{height:.78,diameterTop:.12-i*.025,diameterBottom:.3-i*.055,tessellation:10},scene);
      seg.rotation.x=Math.PI/2;seg.position.z=.38;seg.material=i===2?darkMat:bodyMat;seg.parent=pivot;
      tailJoints.push(pivot);tailParent=pivot;
    }
    makeSphere("tail spade",.3,new B.Vector3(0,0,.72),new B.Vector3(.55,.5,1.35),darkMat,tailParent);
    // Wing pivots allow a full flap instead of scaling two detached blobs.
    const wings=[];
    for(const side of [-1,1]){
      const pivot=new B.TransformNode(side<0?"left wing pivot":"right wing pivot",scene);
      pivot.position.set(side*.63,1.35,.02);pivot.parent=rootRig;
      const upper=B.MeshBuilder.CreateSphere("wing upper", {diameter:1,segments:14},scene);
      upper.scaling.set(.95,.12,.68);upper.position.set(side*.48,0,-.08);upper.rotation.z=side*-.18;upper.material=wingMat;upper.parent=pivot;
      const tip=B.MeshBuilder.CreateSphere("wing tip",{diameter:.62,segments:12},scene);
      tip.scaling.set(.9,.1,.55);tip.position.set(side*.95,.03,.18);tip.rotation.z=side*-.38;tip.material=wingMat;tip.parent=pivot;
      for(let j=0;j<3;j++){
        const rib=B.MeshBuilder.CreateCylinder("wing finger",{height:.72+j*.08,diameter:.045,tessellation:6},scene);
        rib.position.set(side*(.45+j*.24),.035,-.32+j*.22);rib.rotation.z=side*(Math.PI/2-.25-j*.2);rib.material=hornMat;rib.parent=pivot;
      }
      wings.push({pivot,side});
    }
    // Four articulated legs, with small ivory claws.
    const legs=[];
    for(const side of [-1,1])for(const z of [-.58,.72]){
      const pivot=new B.TransformNode("leg pivot",scene);pivot.position.set(side*.56,.77,z);pivot.parent=rootRig;
      makeSphere("drake thigh",.48,new B.Vector3(0,-.18,0),new B.Vector3(.72,1,.85),bodyMat,pivot);
      makeSphere("drake foot",.34,new B.Vector3(0,-.43,-.06),new B.Vector3(1.15,.55,1.2),darkMat,pivot);
      for(let c=-1;c<=1;c++)makeCone("toe claw",.16,.085,new B.Vector3(c*.105,-.46,-.22),new B.Vector3(Math.PI/2,0,0),clawMat,pivot);
      legs.push({pivot,side,z});
    }
    creature={body,rootRig,headPivot,neck,tailJoints,legs,baseY:0};
    wings.forEach((w,i)=>{if(i===0)wingL=w.pivot;else wingR=w.pivot;});
    const shadow=B.MeshBuilder.CreateDisc("soft creature shadow",{radius:.9,tessellation:24},scene);
    shadow.rotation.x=Math.PI/2; shadow.position.set(.25,.045,-.55); shadow.scaling.x=1.2; shadow.material=mat("shadow","#52634c");
    // Keep real-time shadows on the main island props; the ocean stays unshadowed.
    scene.meshes.forEach(mesh => {
      if (mesh === sea) return;
      try { shadows.addShadowCaster(mesh); mesh.receiveShadows = true; } catch (_) {}
    });
    // Gentle environmental movement.
    const clouds=[];
    for(let i=0;i<3;i++){
      const c=B.MeshBuilder.CreateSphere("cloud",{diameter:1.1,segments:8},scene);
      c.scaling=new B.Vector3(1.7,.35,.65); c.position.set(-5+i*4,5.1, -3+(i%2)*5); c.material=mat("cloud "+i,"#f5fbff");
      clouds.push(c);
    }
    engine.runRenderLoop(()=>{
      if(!scene || !scene.activeCamera) return;
      frame += engine.getDeltaTime()/1000;
      creature.rootRig.position.y=.035+Math.sin(frame*2.05)*.055;
      creature.rootRig.rotation.y=Math.sin(frame*.72)*.055;
      creature.headPivot.rotation.y=Math.sin(frame*1.15)*.11;
      creature.headPivot.rotation.x=Math.sin(frame*1.7)*.035;
      creature.neck.rotation.x=Math.sin(frame*1.4)*.035;
      wingL.rotation.x=-.12+Math.sin(frame*3.25)*.28;
      wingR.rotation.x=.12-Math.sin(frame*3.25)*.28;
      wingL.rotation.z=-.18+Math.sin(frame*3.25)*.16;
      wingR.rotation.z=.18-Math.sin(frame*3.25)*.16;
      creature.tailJoints.forEach((joint,i)=>{joint.rotation.y=Math.sin(frame*1.45-i*.55)*(.12+i*.045);});
      creature.legs.forEach((leg,i)=>{leg.pivot.rotation.x=Math.sin(frame*2.05+i*Math.PI/2)*.045;});
      clouds.forEach((c,i)=>{c.position.x=-5+((frame*.18+i*4)%13)});
      scene.render();
    });
    window.addEventListener("resize",resizeHandler,{passive:true});
    root.dataset.ready="true";\n    root.dataset.quality=quality;
  }
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src; script.async = true;
      script.onload = resolve; script.onerror = () => reject(new Error("3D model loader unavailable"));
      document.head.appendChild(script);
    });
  }
  async function loadGlbCreature(token) {
    if (!window.MWAssets || !scene || !creature) return false;
    try {
      const manifest = await window.MWAssets.manifest();
      const bundle = manifest.bundles.find(item => item.id === "creatures-pack-01");
      const asset = bundle?.assets?.find(item => item.id === "starter-creature-glb" && item.format === "glb");
      if (!asset) return false;
      await window.MWAssets.loadBundle("creatures-pack-01");
      if (token !== mountToken || !scene) return false;
      if (!BABYLON.SceneLoader) await loadScript("https://cdn.babylonjs.com/loaders/babylonjs.loaders.min.js");
      const url = await window.MWAssets.assetUrl("creatures-pack-01", asset.id);
      try {
        const imported = await BABYLON.SceneLoader.ImportMeshAsync("", "", url, scene);
        if (token !== mountToken || !scene) { imported.meshes.forEach(mesh => mesh.dispose()); return false; }
        const meshes = imported.meshes.filter(mesh => mesh !== scene.meshes[0] && mesh.getTotalVertices?.() > 0);
        if (!meshes.length) throw new Error("GLB contains no renderable meshes");
        const container = new BABYLON.TransformNode("starter GLB creature", scene);
        meshes.forEach(mesh => { mesh.parent = container; });
        container.position.set(.25, 0, -.55);
        container.scaling.setAll(Number(asset.scale) > 0 ? Number(asset.scale) : 1);
        creature.rootRig.setEnabled(false);
        creature.glbRoot = container;
        return true;
      } finally { URL.revokeObjectURL(url); }
    } catch (error) {
      console.warn("Starter GLB unavailable; retaining original procedural creature:", error);
      return false;
    }
  }
  function syncGameState() {
    const root=$("#mw-scene");
    if(!root || !window.MW?.getState) return;
    const monsters=window.MW.getState()?.monsters||[];
    let note=root.querySelector("[data-mw-world-status]");
    if(!note){note=document.createElement("div");note.dataset.mwWorldStatus="1";note.className="mw-world-status";root.appendChild(note);}
    note.textContent=monsters.length ? "وحوشك: "+monsters.length+" · أعلى مستوى: "+Math.max(...monsters.map(m=>Number(m.level)||1)) : "جزيرتك في انتظار أول وحش";
  }
  function disposeScene() {
    mountToken++;
    if(engine) engine.stopRenderLoop();
    scene?.dispose(); engine?.dispose();
    window.removeEventListener("resize",resizeHandler);
    engine=null; scene=null; canvas=null; creature=null; wingL=null; wingR=null;
    const root=$("#mw-scene");
    if(root){root.dataset.mounted="0";root.dataset.ready="";root.querySelector("canvas")?.remove();root.querySelector("[data-mw-loading]")?.classList.remove("mw-fade");}
  }
  async function mount() {
    const root=$("#mw-scene");
    if(!root) return;
    if(root.dataset.mounted==="1") return;
    root.dataset.mounted="1";
    const token=++mountToken;
    canvas=document.createElement("canvas"); canvas.className="mw-canvas"; canvas.setAttribute("aria-label","3D island game scene");
    root.appendChild(canvas);
    try {
      status(root,"جاري تجهيز ملفات عالم اللعبة…");
      if (window.MWAssets) {
        window.addEventListener("mw:asset-progress", event => {
          const p = event.detail || {};
          if (p.bundle === "starter-island" && p.phase === "start") status(root, "جاري تجهيز ملفات الجزيرة…");
          if (p.bundle === "starter-island" && p.phase === "complete") status(root, "تم تجهيز ملفات الجزيرة");
        });
        try { await window.MWAssets.loadBundle("starter-island"); }
        catch (assetError) { console.warn("Starter asset bundle unavailable; using built-in scene:", assetError); }
      }
      await loadRuntime();
      if(token!==mountToken || $("#mw-scene")!==root) return;
      status(root,"جاري بناء الجزيرة والوحش الأول…");
      buildIsland(root);
      root.classList.add("mw-scene-ready");
      syncGameState();
      status(root,"اسحب لتحريك الكاميرا");
      setTimeout(()=>{const n=root.querySelector("[data-mw-loading]");if(n)n.classList.add("mw-fade")},2600);
    } catch(err) {
      console.error("MONSTER WORLD 3D scene:",err);
      status(root,"تعذر تحميل محرك 3D. تحقق من الاتصال ثم أعد فتح اللعبة.");
      root.classList.add("mw-scene-error");
    }
  }
  document.addEventListener("mw:render",()=>{ if($("#mw-scene")) mount(); else disposeScene(); });
  document.addEventListener("mw:state",syncGameState);
  document.addEventListener("DOMContentLoaded",()=>{ if($("#mw-scene")) mount(); });
  window.addEventListener("pagehide",disposeScene);
})();