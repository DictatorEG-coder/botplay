(() => {
  "use strict";
  const CDN = "https://cdn.babylonjs.com/babylon.js";
  let loading = null, engine = null, scene = null, canvas = null, creature = null, wingL = null, wingR = null, tail = null, frame = 0, lastState = null;
  const $ = s => document.querySelector(s);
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
    [[-4,-1,1],[-3.7,2,.8],[3.7,-2,.9],[4,1,1.05],[1.6,4,.75],[-1.8,4,.8]].forEach(p => tree(...p));
    function house(x, z, scale = 1) {
      const base = B.MeshBuilder.CreateBox("island cottage", { width: 1.7*scale, height: 1.35*scale, depth: 1.5*scale }, scene);
      base.position.set(x, 0.72*scale, z); base.material = wall;
      const r = B.MeshBuilder.CreateCylinder("cottage roof", { height: 1.25*scale, diameterTop: 0, diameterBottom: 2.15*scale, tessellation: 4 }, scene);
      r.rotation.y = Math.PI/4; r.position.set(x, 1.95*scale, z); r.material = roof;
      const door = B.MeshBuilder.CreateBox("cottage door", { width: .38*scale, height: .75*scale, depth: .08 }, scene);
      door.position.set(x, .42*scale, z-.79*scale); door.material = trunk;
    }
    house(2.1, 1.45, .85); house(-2.2, -2.05, .68);
    for (let i=0;i<9;i++) {
      const a=i*Math.PI*2/9, x=Math.cos(a)*4.8, z=Math.sin(a)*4.8;
      const rock=B.MeshBuilder.CreateSphere("shore rock",{diameter:.42+((i%3)*.12),segments:8},scene);
      rock.position.set(x,.08,z); rock.scaling.y=.55; rock.material=stone;
    }
    // Original stylized placeholder creature: a rig-like procedural mesh, ready to be replaced by a GLB character.
    const body = B.MeshBuilder.CreateSphere("starter creature body", { diameter: 1.5, segments: 20 }, scene);
    body.scaling = new B.Vector3(1.05, .82, 1.22); body.position.set(.25, .9, -.55);
    const bodyMat = mat("ember creature", "#e8793e", .62); body.material = bodyMat;
    const belly = B.MeshBuilder.CreateSphere("creature belly", { diameter: .92, segments: 16 }, scene);
    belly.scaling = new B.Vector3(.95,.78,.45); belly.position.set(.25,.72,-1.02); belly.material=mat("belly", "#f5c477");
    const head = B.MeshBuilder.CreateSphere("creature head", { diameter: .92, segments: 18 }, scene);
    head.position.set(.25,1.62,-1.22); head.material=bodyMat;
    const eyeMat=mat("eyes", "#fffdf1"), pupil=mat("pupils", "#26202a");
    for (const x of [-.02,.52]) {
      const eye=B.MeshBuilder.CreateSphere("eye",{diameter:.2,segments:12},scene); eye.position.set(x,1.68,-1.62); eye.material=eyeMat;
      const p=B.MeshBuilder.CreateSphere("pupil",{diameter:.095,segments:10},scene); p.position.set(x+.015,1.67,-1.705); p.material=pupil;
    }
    const hornMat=mat("horns", "#f8d99b");
    for (const x of [-.08,.58]) {
      const h=B.MeshBuilder.CreateCylinder("horn",{height:.42,diameterTop:0,diameterBottom:.18,tessellation:8},scene);
      h.position.set(x,2.05,-1.18); h.rotation.z=x<.2?-.25:.25; h.material=hornMat;
    }
    wingL=B.MeshBuilder.CreateSphere("left wing",{diameter:1,segments:12},scene);
    wingL.scaling=new B.Vector3(.95,.12,.58); wingL.position.set(-.7,1.12,-.45); wingL.rotation.z=-.35; wingL.material=mat("wing membrane", "#c85d37");
    wingR=B.MeshBuilder.CreateSphere("right wing",{diameter:1,segments:12},scene);
    wingR.scaling=new B.Vector3(.95,.12,.58); wingR.position.set(1.2,1.12,-.45); wingR.rotation.z=.35; wingR.material=wingL.material;
    tail=B.MeshBuilder.CreateCylinder("tail",{height:1.05,diameterTop:.08,diameterBottom:.28,tessellation:10},scene);
    tail.position.set(.25,.72,.55); tail.rotation.x=Math.PI/2.4; tail.material=bodyMat;
    const feet=[];
    for (const x of [-.28,.78]) for (const z of [-.15,.65]) {
      const f=B.MeshBuilder.CreateSphere("foot",{diameter:.34,segments:10},scene);
      f.scaling=new B.Vector3(1,.62,1.2); f.position.set(x,.28,z); f.material=bodyMat; feet.push(f);
    }
    creature={body,head,feet,baseY:.9};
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
      body.position.y=.9+Math.sin(frame*2.1)*.075;
      head.rotation.z=Math.sin(frame*1.25)*.045;
      wingL.rotation.z=-.35+Math.sin(frame*4.1)*.18;
      wingR.rotation.z=.35-Math.sin(frame*4.1)*.18;
      tail.rotation.z=Math.sin(frame*1.6)*.12;
      feet.forEach((f,i)=>{f.position.y=.28+Math.max(0,Math.sin(frame*2.1+i*Math.PI))*0.045});
      clouds.forEach((c,i)=>{c.position.x=-5+((frame*.18+i*4)%13)});
      scene.render();
    });
    window.addEventListener("resize",()=>engine?.resize(),{passive:true});
    root.dataset.ready="true";
  }
  async function mount() {
    const root=$("#mw-scene");
    if(!root) return;
    if(root.dataset.mounted==="1") return;
    root.dataset.mounted="1";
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
      status(root,"جاري بناء الجزيرة والوحش الأول…");
      buildIsland(root);
      root.classList.add("mw-scene-ready");
      status(root,"اسحب لتحريك الكاميرا");
      setTimeout(()=>{const n=root.querySelector("[data-mw-loading]");if(n)n.classList.add("mw-fade")},2600);
    } catch(err) {
      console.error("MONSTER WORLD 3D scene:",err);
      status(root,"تعذر تحميل محرك 3D. تحقق من الاتصال ثم أعد فتح اللعبة.");
      root.classList.add("mw-scene-error");
    }
  }
  document.addEventListener("mw:render",()=>{ if($("#mw-scene")) mount(); });
  document.addEventListener("DOMContentLoaded",()=>{ if($("#mw-scene")) mount(); });
  window.addEventListener("pagehide",()=>{engine?.stopRenderLoop();scene?.dispose();engine?.dispose();engine=null;scene=null});
})();