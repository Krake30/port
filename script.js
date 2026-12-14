import * as THREE from "three";

const projects = [
  { name:"Hangman", kind:"WORD GAME", url:"https://krake30.github.io/Hangman/", description:"A browser-based take on the classic word guessing game." },
  { name:"Bible", kind:"SCRIPTURE READER", url:"https://krake30.github.io/Bible/#Exodus%205", description:"An online Bible reader, opening to Exodus 5." },
  { name:"Click Frenzy", kind:"ARCADE GAME", url:"https://krake30.github.io/Click-Frenzy/", description:"A fast-paced browser arcade game." },
  { name:"Dodger", kind:"ARCADE GAME", url:"https://krake30.github.io/Dodger/", description:"A game about dodging incoming obstacles." },
  { name:"Inspirational Quotes", kind:"QUOTE APP", url:"https://krake30.github.io/Inspirational-Quotes/", description:"A collection of inspirational quotes." },
  { name:"Picture Finder", kind:"IMAGE SEARCH", url:"https://krake30.github.io/Picture-Finder/", description:"A tool for finding pictures." },
  { name:"Tic Tac Toe", kind:"ARCADE GAME", url:"https://krake30.github.io/TIC-TAC-TOE/", description:"A playable Tic Tac Toe game." },
  { name:"Snake Game", kind:"ARCADE GAME", url:"https://krake30.github.io/Snake-Game/", description:"A classic snake game." },
  { name:"Weather", kind:"WEATHER APP", url:"https://krake30.github.io/Weather/", description:"A weather lookup app." },
  { name:"Calculator", kind:"UTILITY", url:"https://krake30.github.io/Calculator/", description:"A browser-based calculator." }
];

const projectLocations = [
  [-105,-105],[105,-105],[-105,-35],[105,-35],[-105,35],
  [105,35],[-105,105],[105,105],[-35,105],[35,-35]
];

const canvas = document.querySelector("#world");
const loading = document.querySelector("#loading");
const intro = document.querySelector("#intro");
const miniMap = document.querySelector("#mini-map");
const mapContext = miniMap.getContext("2d");
const beamPrompt = document.querySelector("#beam-prompt");
const beamPanel = document.querySelector("#beam-panel");
const pressed = new Set();
const collisionBoxes = [];
const projectSites = [];
const cars = [];
const pedestrians = [];
const gates = [];
const landmarks = [];

const state = {
  paused:false,
  cameraMode:"third",
  beam:null,
  beamProgress:0,
  nearby:null,
  challenge:null,
  challengeProgress:0,
  tractorTargets:new Set(),
  time:0,
  toastTimer:0
};

const start = new THREE.Vector3(0,42,-188);
const saucer = { position:start.clone(), velocity:new THREE.Vector3(), yaw:0, speed:0 };
const forward = new THREE.Vector3();
const strafe = new THREE.Vector3();
const clock = new THREE.Clock();

let renderer, scene, camera, sun, fill, ufo, beam, beamLight, water, stars, trafficRoot, pedestrianRoot;

initialize();

function initialize() {
  createRenderer();
  createScene();
  createWorld();
  createUfo();
  createBeam();
  createActivity();
  createChallenges();
  setupUI();
  resize();
  requestAnimationFrame(animate);
  requestAnimationFrame(() => loading.classList.add("is-ready"));
}

function mat(color, roughness=0.75, options={}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness:options.metalness||0,
    map:options.map||null,
    emissive:options.emissive||0x000000,
    emissiveIntensity:options.emissiveIntensity||0
  });
}

function createRenderer() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias:true, powerPreference:"high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
}

function createScene() {
  scene = new THREE.Scene();
  const sky=document.createElement("canvas"); sky.width=1024; sky.height=512;
  const skyContext=sky.getContext("2d");
  const skyGradient=skyContext.createLinearGradient(0,0,0,512);
  skyGradient.addColorStop(0,"#07162a");
  skyGradient.addColorStop(0.28,"#17314a");
  skyGradient.addColorStop(0.62,"#6e7182");
  skyGradient.addColorStop(1,"#d2a77c");
  skyContext.fillStyle=skyGradient; skyContext.fillRect(0,0,1024,512);
  for(let i=0;i<16;i++){
    const x=(i*173)%1024,y=90+(i*43)%150,w=140+(i*31)%220;
    skyContext.fillStyle=`rgba(235,238,232,${0.07+(i%4)*0.025})`;
    skyContext.beginPath(); skyContext.ellipse(x,y,w,12,0,0,Math.PI*2); skyContext.fill();
  }
  const skyTexture=new THREE.CanvasTexture(sky); skyTexture.colorSpace=THREE.SRGBColorSpace;
  scene.background=skyTexture;
  scene.fog = new THREE.FogExp2(0x9baab0, 0.00058);
  camera = new THREE.PerspectiveCamera(58, innerWidth/innerHeight, 0.1, 1100);
  camera.position.set(0,52,-112);

  scene.add(new THREE.HemisphereLight(0xd0dbea,0x55584d,2.15));
  sun = new THREE.DirectionalLight(0xffdfbd,4.2);
  sun.position.set(-180,240,-220);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.camera.left=-280;
  sun.shadow.camera.right=280;
  sun.shadow.camera.top=280;
  sun.shadow.camera.bottom=-280;
  sun.shadow.camera.near=1;
  sun.shadow.camera.far=700;
  sun.shadow.bias=-0.00028;
  scene.add(sun);
  fill = new THREE.DirectionalLight(0xaec7dc,1.35);
  fill.position.set(180,120,180);
  scene.add(fill);
}

function box(w,h,d,material,x,y,z,parent=scene) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
  mesh.position.set(x,y,z);
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}

function cylinder(rt,rb,h,segments,material,x,y,z,parent=scene) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,segments),material);
  mesh.position.set(x,y,z);
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}

function createWorld() {
  const groundTexture = createGroundTexture();
  const groundGeometry=new THREE.PlaneGeometry(1000,1000,32,32);
  const groundPosition=groundGeometry.attributes.position;
  for(let i=0;i<groundPosition.count;i++){
    const gx=groundPosition.getX(i);
    const gy=groundPosition.getY(i);
    const outside=Math.max(0,Math.abs(gx)-330)/670+Math.max(0,Math.abs(gy)-330)/670;
    const height=Math.sin(gx*0.018)*Math.cos(gy*0.014)*outside*3.8;
    groundPosition.setZ(i,height);
  }
  groundGeometry.computeVertexNormals();
  const ground = new THREE.Mesh(
    groundGeometry,
    mat(0x6c7667,0.96,{map:groundTexture})
  );
  ground.rotation.x=-Math.PI/2;
  ground.position.y=-0.7;
  ground.receiveShadow=true;
  scene.add(ground);

  createRoadNetwork();
  createDistricts();
  createWaterfront();
  createMountains();
  createParks();
  createProjectBuildings();
  createStars();
}

function createGroundTexture() {
  const c=document.createElement("canvas"); c.width=c.height=256;
  const ctx=c.getContext("2d");
  ctx.fillStyle="#65705f"; ctx.fillRect(0,0,256,256);
  for(let i=0;i<1800;i++){
    const g=75+(i*43)%50;
    ctx.fillStyle=`rgba(${g},${g+18},${g-24},0.12)`;
    ctx.fillRect((i*71)%256,(i*137)%256,1+(i%3),1+(i%2));
  }
  const texture=new THREE.CanvasTexture(c);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(30,30);
  texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}

function createRoadNetwork() {
  const roadMat=mat(0x31343a,0.82,{metalness:0.08});
  const curbMat=mat(0xaaa89f,0.88);
  const lineMat=new THREE.MeshBasicMaterial({color:0xd3c59e});

  for(const x of [-280,-210,-140,-70,0,70,140,210,280]){
    box(16,0.12,820,roadMat,x,-0.5,0);
    box(0.18,0.04,820,lineMat,x, -0.39,0);
  }
  for(const z of [-280,-210,-140,-70,0,70,140,210,280]){
    box(820,0.12,16,roadMat,0,-0.5,z);
    box(820,0.04,0.18,lineMat,0,-0.39,z);
  }
  for(const x of [-288,-272,-202,-218,202,218,272,288]){
    box(0.8,0.22,820,curbMat,x,-0.25,0);
  }
  for(const z of [-288,-272,-202,-218,202,218,272,288]){
    box(820,0.22,0.8,curbMat,0,-0.25,z);
  }

  const sidewalkMat=mat(0x929187,0.86);
  for(const x of [-288,-272,-202,-218,202,218,272,288]){
    box(3.2,0.18,820,sidewalkMat,x, -0.14,0);
  }
  for(const z of [-288,-272,-202,-218,202,218,272,288]){
    box(820,0.18,3.2,sidewalkMat,0,-0.14,z);
  }

  for(const x of [-280,-210,-140,-70,0,70,140,210,280]){
    for(let z=-400;z<=400;z+=24){
      box(0.18,0.028,9,lineMat,x-4,-0.38,z);
      box(0.18,0.028,9,lineMat,x+4,-0.38,z);
    }
  }
  for(const z of [-280,-210,-140,-70,0,70,140,210,280]){
    for(let x=-400;x<=400;x+=24){
      box(9,0.028,0.18,lineMat,x,-0.38,z-4);
      box(9,0.028,0.18,lineMat,x,-0.38,z+4);
    }
  }

  for(const x of [-280,-210,-140,-70,0,70,140,210,280]){
    for(const z of [-280,-210,-140,-70,0,70,140,210,280]){
      for(let stripe=-3;stripe<=3;stripe++){
        box(0.7,0.025,5.2,lineMat,x+stripe*1.35,-0.34,z-8.2);
        box(5.2,0.025,0.7,lineMat,x-8.2,-0.34,z+stripe*1.35);
      }
    }
  }

  const highwayMat=mat(0x272b31,0.75,{metalness:0.12});
  box(36,0.18,920,highwayMat,-350,-0.42,0);
  box(920,0.18,36,highwayMat,0,-0.42,-350);
  for(let z=-420;z<420;z+=18){
    box(0.45,0.03,8,lineMat,-350,-0.29,z);
  }
  for(let x=-420;x<420;x+=18){
    box(8,0.03,0.45,lineMat,x,-0.29,-350);
  }
  createOverpasses();
}

function createOverpasses() {
  const concrete=mat(0x777870,0.88);
  box(40,2.2,16,concrete,-350,7,120);
  box(40,2.2,16,concrete,-350,7,-120);
  for(const x of [-370,-330]){
    cylinder(1.1,1.4,7,12,concrete,x,3.5,120);
    cylinder(1.1,1.4,7,12,concrete,x,3.5,-120);
  }
  box(16,2.2,40,concrete,120,7,-350);
  box(16,2.2,40,concrete,-120,7,-350);
  for(const z of [-370,-330]){
    cylinder(1.1,1.4,7,12,concrete,120,3.5,z);
    cylinder(1.1,1.4,7,12,concrete,-120,3.5,z);
  }
}

function createDistricts() {
  createArtDirectedDowntown();
  createTrafficLights();
}

function createWestResidential() {
  const homes=[];
  for(const x of [-315,-245,-175]){
    for(const z of [-175,-105,-35,35,105,175]){
      homes.push([x,z,22+(z%3)*2,20+(x%5)*2,18+(Math.abs(x+z)%3)*4,"residential"]);
    }
  }
  homes.forEach((h,i)=>createAuthoredLowRise(h[0],h[1],h[2],h[3],h[4],i%2?"brick":"stucco"));
}

function createEastCommercial() {
  const shops=[];
  for(const x of [245,315]){
    for(const z of [-175,-105,-35,35,105,175]){
      shops.push([x,z,34+(z%4)*3,28+(x%3)*2,18+(Math.abs(x-z)%4)*2]);
    }
  }
  shops.forEach((s,i)=>createAuthoredLowRise(s[0],s[1],s[2],s[3],s[4],i%2?"retail":"concrete"));
}

function createIndustrialDistrict(){
  const plants=[];
  for(const x of [-315,-245,-175]){
    for(const z of [245,315]){
      plants.push([x,z,38+(x%5)*2,32+(z%4)*2,12+(Math.abs(x+z)%4)*2]);
    }
  }
  plants.forEach((p,i)=>{
    const group=new THREE.Group();group.position.set(p[0],0,p[1]);scene.add(group);
    box(p[2],p[4],p[3],mat(i%2?0x677075:0x78756e,0.66,{metalness:0.28}),0,p[4]/2,0,group);
    box(p[2]*0.82,1.2,p[3]*0.82,mat(0x52595b,0.5,{metalness:0.5}),0,p[4]+0.6,0,group);
    for(let x=-p[2]*0.38;x<=p[2]*0.38;x+=p[2]*0.38){
      cylinder(0.12,0.18,7,8,mat(0x747978,0.4,{metalness:0.7}),x,p[4]+3.5,0,group);
    }
    box(p[2]*0.34,3.6,0.25,mat(0x3d4b56,0.18,{metalness:0.72}),0,2.2,-p[3]/2-0.12,group);
    collisionBoxes.push({x:p[0],z:p[1],halfW:p[2]*0.56,halfD:p[3]*0.56,height:p[4]});
  });
}

function createAuthoredLowRise(x,z,w,d,h,style){
  const group=new THREE.Group();group.position.set(x,0,z);scene.add(group);
  const colors={brick:0x8e7767,stucco:0xb5ad99,retail:0x8c8d88,concrete:0x777e80};
  const shell=mat(colors[style]||0x777e80,0.7,{metalness:style==="concrete"?0.18:0.05});
  box(w,h,d,shell,0,h/2,0,group);
  if(style==="residential"||style==="brick"||style==="stucco"){
    for(let floor=4;floor<h-3;floor+=5){
      box(w*0.88,0.14,d*0.88,mat(0x77766e,0.5,{metalness:0.25}),0,floor,0,group);
      for(let col=-1;col<=1;col++){
        box(2.1,2.3,0.08,mat(0x506b78,0.24,{metalness:0.68}),col*w*0.25,floor,-d/2-0.04,group);
      }
    }
  }else{
    box(w*0.95,3.4,d*0.9,mat(0x536973,0.25,{metalness:0.72,emissive:0x1e3038,emissiveIntensity:0.08}),0,2.2,-d*0.02,group);
  }
  box(w*0.4,0.16,1.2,mat(0x9d9a90,0.58,{metalness:0.2}),0,4.2,-d/2-0.6,group);
  box(w*0.7,0.24,d*0.7,mat(0x5f6462,0.5,{metalness:0.55}),0,h+0.12,0,group);
  collisionBoxes.push({x,z,halfW:w*0.56,halfD:d*0.56,height:h});
}

function createArtDirectedDowntown() {
  createFutureLandmarks();
  createElevatedTransit();
  const buildings=[
    {x:-105,z:-105,w:34,d:30,h:112,style:"glass",name:"ONE WEST"},
    {x:-34,z:-105,w:42,d:32,h:82,style:"step",name:"CIVIC CENTER"},
    {x:38,z:-105,w:28,d:31,h:128,style:"glass",name:"MERIDIAN"},
    {x:108,z:-105,w:38,d:34,h:68,style:"concrete",name:"PACIFIC HOUSE"},
    {x:-105,z:-34,w:29,d:26,h:74,style:"office",name:"HARBOR TRUST"},
    {x:-34,z:-34,w:22,d:24,h:96,style:"slender",name:"NOVA"},
    {x:38,z:-34,w:44,d:28,h:58,style:"concrete",name:"FEDERAL PLAZA"},
    {x:108,z:-34,w:31,d:30,h:88,style:"glass",name:"SOLACE"},
    {x:-105,z:38,w:38,d:32,h:64,style:"residential",name:"THE ELLISON"},
    {x:-34,z:38,w:26,d:28,h:118,style:"office",name:"ATLAS"},
    {x:38,z:38,w:34,d:30,h:92,style:"glass",name:"CALDERA"},
    {x:108,z:38,w:24,d:26,h:70,style:"residential",name:"HAYDEN"},
    {x:-105,z:108,w:27,d:29,h:48,style:"commercial",name:"MARKET ROW"},
    {x:-34,z:108,w:36,d:30,h:76,style:"office",name:"WESTLINE"},
    {x:38,z:108,w:24,d:25,h:52,style:"commercial",name:"CAMPUS 04"},
    {x:108,z:108,w:42,d:34,h:62,style:"step",name:"CENTURY"}
  ];

  createFutureDistrictPlazas();

  const park=mat(0x53684a,0.96);
  box(92,0.16,72,park,-172,-0.48,-170);
  for(const x of [-205,-172,-139]){
    cylinder(0.32,0.52,5.4,8,mat(0x68553e,0.88),x,2.7,-170);
    const crown=new THREE.Mesh(new THREE.SphereGeometry(2.35,10,7),mat(0x4b6749,0.88));
    crown.position.set(x,6,-170); crown.castShadow=true; scene.add(crown);
  }
  createPromenade();
}

function createFutureLandmarks() {
  const chrome=mat(0x91a8b7,0.18,{metalness:0.92,emissive:0x1a2c38,emissiveIntensity:0.12});
  const pearl=mat(0xd5d4cb,0.3,{metalness:0.58,emissive:0x31363b,emissiveIntensity:0.08});
  const cyan=mat(0x65bcd0,0.18,{metalness:0.72,emissive:0x45b0c8,emissiveIntensity:0.52});
  const amber=mat(0xd7aa67,0.22,{metalness:0.7,emissive:0xb58442,emissiveIntensity:0.38});

  // Helix megatower.
  const helix=new THREE.Group(); helix.position.set(0,0,-105); scene.add(helix);
  cylinder(18,24,150,12,chrome,0,75,0,helix);
  cylinder(15,19,84,10,pearl,0,192,0,helix);
  cylinder(10,14,48,8,chrome,0,258,0,helix);
  for(let level=18;level<220;level+=12){
    const band=new THREE.Mesh(new THREE.TorusGeometry(19-(level*0.018),0.32,8,48),level%24===18?cyan:amber);
    band.position.y=level;
    band.rotation.x=Math.PI/2;
    band.rotation.z=level*0.035;
    band.castShadow=false;
    helix.add(band);
  }
  for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
    const arm=box(38,1.2,3.2,cyan,Math.cos(angle)*25,128,Math.sin(angle)*25,helix);
    arm.rotation.y=-angle;
  }
  collisionBoxes.push({x:0,z:-105,halfW:25,halfD:25,height:300});

  // Orbital civic arc.
  const civic=new THREE.Group(); civic.position.set(-205,0,-220); scene.add(civic);
  box(72,42,42,pearl,0,21,0,civic);
  box(58,62,58,chrome,0,73,0,civic);
  const arch=new THREE.Mesh(new THREE.TorusGeometry(38,2.4,12,64,Math.PI),cyan);
  arch.position.set(0,74,0);
  arch.rotation.z=-Math.PI/2;
  arch.castShadow=false;
  civic.add(arch);
  for(let i=0;i<5;i++){
    box(46-i*5,1.0,46-i*5,amber,0,105+i*10,0,civic);
  }

  // Twin orbital bridges.
  for(const z of [-20,55]){
    const bridge=new THREE.Group(); bridge.position.set(0,0,z); scene.add(bridge);
    box(330,2.8,3.8,chrome,0,42,0,bridge);
    box(330,0.7,8.0,cyan,0,39.2,0,bridge);
    for(const x of [-150,-50,50,150]){
      cylinder(1.0,1.5,42,12,pearl,x,21,0,bridge);
    }
  }
}

function createElevatedTransit(){
  const railMat=mat(0x9eaeb7,0.25,{metalness:0.82});
  const energy=mat(0x72c9de,0.16,{metalness:0.7,emissive:0x72c9de,emissiveIntensity:0.82});
  for(const z of [-140,-70,0,70,140]){
    box(520,1.1,5.8,railMat,0,14,z);
    box(520,0.24,1.2,energy,0,15,z);
    for(let x=-240;x<=240;x+=60){
      cylinder(0.8,1.15,14,10,railMat,x,7,z);
    }
  }

  const railCars=[];
  for(let i=0;i<8;i++){
    const car=new THREE.Mesh(new THREE.CapsuleGeometry(2.4,8,4,12),mat(0xd9e2e6,0.16,{metalness:0.84,emissive:0x31556a,emissiveIntensity:0.2}));
    car.scale.z=0.72;
    car.rotation.z=Math.PI/2;
    car.position.set(-230+i*62,15.8,[-140,-70,0,70,140][i%5]);
    car.castShadow=true;
    scene.add(car);
    railCars.push({mesh:car,direction:i%2?1:-1,speed:5+(i%3)});
  }
  window.futureRailCars=railCars;
}

function createDesignedBuilding(building,index){
  const {x,z,w,d,h,style}=building;
  const group=new THREE.Group();
  group.position.set(x,0,z);
  scene.add(group);

  const concrete=mat(index%3===0?0xc3c3b9:0x8f9a9b,0.42,{metalness:0.42});
  const darkGlass=mat(0x31536a,0.12,{metalness:0.88,emissive:0x1d5266,emissiveIntensity:0.18});
  const paleGlass=mat(0x89aab8,0.12,{metalness:0.82,emissive:0x315a70,emissiveIntensity:0.12});
  const trim=mat(0xbfc8c8,0.22,{metalness:0.78});

  if(style==="glass"){
    box(w,h,d,paleGlass,0,h/2,0,group);
    box(w*0.82,h*0.18,d*0.82,darkGlass,0,h*0.91,0,group);
    for(let floor=18;floor<h-8;floor+=18){
      const ring=new THREE.Mesh(new THREE.TorusGeometry(w*0.58,0.16,6,48),trim);
      ring.position.set(0,floor,0);
      ring.rotation.x=Math.PI/2;
      ring.scale.z=d/w;
      ring.castShadow=false;
      group.add(ring);
    }
  }else if(style==="step"){
    box(w,h*0.72,d,concrete,0,h*0.36,0,group);
    box(w*0.72,h*0.28,d*0.78,concrete,0,h*0.86,0,group);
    box(w*0.44,h*0.18,d*0.46,darkGlass,0,h*0.95,0,group);
  }else if(style==="slender"){
    cylinder(w*0.48,w*0.52,h,12,darkGlass,0,h/2,0,group);
    box(w*0.08,h*0.86,0.18,trim,-w*0.22,h*0.43,-d*0.43,group);
    box(w*0.08,h*0.86,0.18,trim,w*0.22,h*0.43,-d*0.43,group);
  }else if(style==="residential"){
    box(w,h,d,concrete,0,h/2,0,group);
    for(let floor=7;floor<h-5;floor+=7){
      box(w*0.86,0.16,d*0.92,trim,0,floor,-d*0.02,group);
      if(floor%14===7) box(w*0.74,0.7,1.2,trim,0,floor+0.8,-d*0.5-0.3,group);
    }
  }else if(style==="office"){
    box(w,h,d,concrete,0,h/2,0,group);
    for(const side of [-1,1]){
      box(0.55,h*0.92,0.55,trim,side*w*0.42,h*0.46,-d*0.46,group);
    }
  }else if(style==="commercial"){
    box(w,h,d,concrete,0,h/2,0,group);
  }else{
    box(w,h,d,concrete,0,h/2,0,group);
  }

  addArchitecturalWindows(group,w,d,h,style,index);
  addEntranceAndLobby(group,w,d,h);
  addDetailedRoof(group,w,d,h,style);
  addBuildingSign(group,building.name,w,h);

  collisionBoxes.push({x,z,halfW:w*0.56,halfD:d*0.56,height:h});
}

function addArchitecturalWindows(group,w,d,h,style,index){
  const glass=mat(style==="glass"?0x4d6575:0x5f6c72,0.18,{metalness:0.78,emissive:0x2a3b42,emissiveIntensity:0.06});
  const warm=mat(0xc4ad8a,0.38,{metalness:0.12,emissive:0x7e6846,emissiveIntensity:0.08});
  if(style==="slender"){
    for(let floor=6;floor<h-5;floor+=7){
      box(w*0.76,2.4,0.08,glass,0,floor,-d*0.45,group);
    }
    return;
  }
  const columns=Math.max(4,Math.floor(w/5));
  for(let floor=5;floor<h-4;floor+=(style==="residential"?7:5)){
    for(let col=0;col<columns;col++){
      if((floor+col+index)%13===0) continue;
      const x=-w/2+(col+0.5)*w/columns;
      const matFor=(floor+col*3+index)%9===0?warm:glass;
      box(1.55,2.25,0.075,matFor,x,floor,-d/2-0.045,group);
      if(style==="office"||style==="glass"){
        box(0.12,2.45,0.12,mat(0x737978,0.3,{metalness:0.72}),x-w/columns*0.5,floor,-d/2-0.08,group);
      }
    }
  }
  for(let col=0;col<4;col++){
    box(0.18,h*0.74,0.18,mat(0x686e70,0.28,{metalness:0.72}),
      -w*0.46+col*w*0.307,h*0.37,-d/2-0.12,group);
  }
}

function addEntranceAndLobby(group,w,d,h){
  const stone=mat(0x7b7c76,0.58,{metalness:0.1});
  const glazing=mat(0x344d60,0.14,{metalness:0.82,emissive:0x1b2d38,emissiveIntensity:0.12});
  box(w*0.3,4.8,0.35,glazing,0,2.6,-d/2-0.18,group);
  box(w*0.38,0.22,2.0,stone,0,5.05,-d/2-0.8,group);
  box(w*0.34,0.16,0.12,mat(0xc0b7a6,0.42,{metalness:0.5}),0,5.38,-d/2-1.15,group);
  for(const side of [-1,1]){
    box(0.12,5.2,0.12,stone,side*w*0.17,2.6,-d/2-0.25,group);
  }
}

function addDetailedRoof(group,w,d,h,style){
  const equipment=mat(0x777a78,0.48,{metalness:0.58});
  box(w*0.84,0.32,d*0.84,equipment,0,h+0.16,0,group);
  box(w*0.18,1.3,d*0.22,equipment,-w*0.22,h+0.82,-d*0.18,group);
  box(w*0.13,0.9,d*0.18,equipment,w*0.25,h+0.62,d*0.12,group);
  if(style==="glass"||style==="office"){
    cylinder(0.08,0.12,5.2,8,equipment,0,h+2.8,0,group);
  }
  if(style==="commercial"){
    box(w*0.58,0.18,0.18,equipment,0,h+0.4,-d*0.2,group);
  }
}

function addBuildingSign(group,name,w,h){
  const c=document.createElement("canvas"); c.width=512;c.height=96;
  const ctx=c.getContext("2d");
  ctx.fillStyle="rgba(28,32,36,0.86)";ctx.fillRect(0,0,512,96);
  ctx.fillStyle="#d9d2c4";ctx.font="600 38px Arial";ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.fillText(name,256,48);
  const texture=new THREE.CanvasTexture(c);
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w*0.7,18),3.1),new THREE.MeshBasicMaterial({map:texture,transparent:true}));
  sign.position.set(0,h*0.16,-11.2); group.add(sign);
}

function createFutureDistrictPlazas(){
  const plaza=mat(0xaeb4b1,0.72,{metalness:0.24});
  const line=mat(0x75cbd7,0.22,{metalness:0.72,emissive:0x75cbd7,emissiveIntensity:0.7});
  for(const [x,z,w,d] of [[-105,-105,58,58],[105,-105,58,58],[-105,105,58,58],[105,105,58,58],[0,38,72,58]]){
    box(w,0.28,d,plaza,x,-0.42,z);
    box(w*0.84,0.08,d*0.84,line,x,-0.21,z);
  }

  const columns=[
    [-105,-105],[105,-105],[-105,105],[105,105],
    [-35,35],[35,35],[-105,-35],[105,-35]
  ];
  columns.forEach(([x,z],i)=>{
    const group=new THREE.Group(); group.position.set(x,0,z); scene.add(group);
    const shell=mat(i%2?0x9aaeb5:0xbfc3bc,0.25,{metalness:0.72,emissive:0x203f48,emissiveIntensity:0.1});
    cylinder(7-i%3,10-i%3,58+(i%4)*14,10,shell,0,(58+(i%4)*14)/2,0,group);
    for(let y=12;y<55;y+=10){
      const band=new THREE.Mesh(new THREE.TorusGeometry(8+i%3,0.18,6,36),
        mat(i%2?0x65bcd0:0xd7aa67,0.16,{metalness:0.72,emissive:i%2?0x65bcd0:0xd7aa67,emissiveIntensity:0.55}));
      band.position.set(0,y,0); band.rotation.x=Math.PI/2; group.add(band);
    }
    const garden=mat(0x4f704f,0.9);
    cylinder(8,8,1.2,12,garden,0,58+(i%4)*14+0.8,0,group);
  });
}

function createPromenade(){
  const promenade=mat(0x9e9a8d,0.82,{metalness:0.08});
  box(240,0.22,9,promenade,-20,-0.22,175);
  box(240,0.22,9,promenade,-20,-0.22,-175);
  const lamp=mat(0x4f5353,0.34,{metalness:0.82});
  for(let x=-130;x<=110;x+=40){
    cylinder(0.08,0.12,5.8,8,lamp,x,2.9,175);
    cylinder(0.08,0.12,5.8,8,lamp,x,2.9,-175);
  }
  for(let i=-150;i<=150;i+=50){
    const crown=new THREE.Mesh(new THREE.SphereGeometry(1.8,8,6),mat(0x4f6849,0.88));
    crown.position.set(i,5.2,175); crown.castShadow=true; scene.add(crown);
  }
}

function createDistrictBuilding(x,z,district,di) {
  const seed=Math.abs(Math.sin(x*12.9898+z*78.233)*43758.5453)%1;
  const w=18+seed*12;
  const d=18+((seed*3.71)%1)*12;
  const h=district.min+((seed*7.13)%1)*(district.max-district.min);
  const group=new THREE.Group();
  group.position.set(x,0,z);
  scene.add(group);

  const shellMat=mat(district.colors[di%district.colors.length],0.48,{metalness:0.32});
  const facade=box(w,h,d,shellMat,0,h/2,z===z?0:0,group);
  const roof=box(w*0.78,1.2,d*0.78,mat(0x41454b,0.55,{metalness:0.6}),0,h+0.6,0,group);
  const windowMat=new THREE.MeshStandardMaterial({color:0xffdda0,emissive:0xe7a85d,emissiveIntensity:0.65,roughness:0.38,metalness:0.18});
  for(let side=0;side<4;side++){
    const across=side<2?w:d;
    const count=Math.max(2,Math.floor(across/5));
    for(let floor=0;floor<Math.min(5,Math.floor(h/8));floor++){
      for(let col=0;col<count;col++){
        if((floor+col+Math.floor(seed*5))%4===0) continue;
        const offset=-across/2+(col+0.5)*across/count;
        const y=4+floor*6.2;
        if(side===0) box(1.2,2.2,0.08,windowMat,offset,y,-d/2-0.04,group);
        if(side===1) box(1.2,2.2,0.08,windowMat,offset,y,d/2+0.04,group);
        if(side===2) box(0.08,2.2,1.2,windowMat,-w/2-0.04,y,offset,group);
        if(side===3) box(0.08,2.2,1.2,windowMat,w/2+0.04,y,offset,group);
      }
    }
  }
  box(w*0.72,0.18,1.0,mat(0x31343a,0.45,{metalness:0.7}),0,2.8,-d/2-0.5,group);
  collisionBoxes.push({x,z,halfW:w*0.55,halfD:d*0.55,height:h});
}

function createTrafficLights() {
  const poleMat=mat(0x252a2d,0.35,{metalness:0.82});
  for(const x of [-210,-140,-70,70,140,210]){
    for(const z of [-210,-140,-70,70,140,210]){
      const g=new THREE.Group(); g.position.set(x,z,0);
      cylinder(0.08,0.12,5.8,8,poleMat,0,2.9,0,g);
      cylinder(0.32,0.48,0.32,10,poleMat,0,0.16,0,g);
      box(3.4,0.12,0.12,poleMat,1.7,5.7,0,g);
      box(0.65,1.7,0.32,mat(0x1c2021,0.58,{metalness:0.5}),0.7,5.8,0,g);
      for(let i=0;i<3;i++){
        const colors=[0xff5148,0xffc85a,0x62c98c];
        const bulb=new THREE.Mesh(new THREE.SphereGeometry(0.13,8,6),new THREE.MeshBasicMaterial({color:colors[i]}));
        bulb.position.set(0.7,6.25-i*0.47,-0.18); g.add(bulb);
      }
      g.rotation.y=(x+z)%140===0?Math.PI/2:0;
      scene.add(g);
    }
  }
}

function createWaterfront() {
  const beach=mat(0xc6b58a,0.96);
  box(1000,0.08,110,beach,0,-0.55,420);
  const seawall=mat(0x77786f,0.78,{metalness:0.08});
  box(1000,1.2,3.8,seawall,0,-0.05,369);
  box(1000,0.24,7.2,mat(0xa5a39a,0.82),0,0.58,362);
  for(let x=-480;x<=480;x+=24){
    box(1.1,0.9,1.1,seawall,x,0.1,369);
  }
  water=new THREE.Mesh(
    new THREE.PlaneGeometry(1000,260,42,20),
    new THREE.MeshPhysicalMaterial({color:0x315c73,roughness:0.14,metalness:0.35,transparent:true,opacity:0.9,clearcoat:1,clearcoatRoughness:0.08})
  );
  water.rotation.x=-Math.PI/2;
  water.position.set(0,-0.38,520);
  scene.add(water);
  const palmTrunk=mat(0x70543a,0.88);
  const palmLeaf=mat(0x405c42,0.9);
  for(let i=0;i<12;i++){
    const x=-470+i*32;
    cylinder(0.32,0.48,5.8,7,palmTrunk,x,2.5,390+(i%3)*8);
    const crown=new THREE.Mesh(new THREE.SphereGeometry(1.5,8,5),palmLeaf);
    crown.position.set(x,5.8,390+(i%3)*8); crown.scale.set(1.8,0.42,1.2); crown.castShadow=true; scene.add(crown);
  }
}

function createMountains() {
  const mountainMat=mat(0x59604f,0.94);
  for(let i=0;i<24;i++){
    const x=-500+i*44;
    const h=70+(i*31)%110;
    const mountain=new THREE.Mesh(new THREE.ConeGeometry(42+(i%4)*12,h,7),mountainMat);
    mountain.position.set(x,h/2-1,-430-(i%5)*16);
    mountain.rotation.y=i*0.31;
    mountain.castShadow=true; mountain.receiveShadow=true; scene.add(mountain);
  }
}

function createParks() {
  const parkMat=mat(0x596c4d,0.94);
  [{x:-250,z:-280,w:100,d:90},{x:250,z:300,w:110,d:86},{x:-250,z:340,w:94,d:72}].forEach(p=>{
    box(p.w,0.14,p.d,parkMat,p.x,-0.5,p.z);
    for(let i=-1;i<=1;i++){
      const x=p.x+i*p.w*0.28;
      const trunk=mat(0x6a5540,0.88);
      const leaf=mat(0x46644a,0.88);
      cylinder(0.38,0.62,4.8,7,trunk,x,2.4,p.z);
      const crown=new THREE.Mesh(new THREE.SphereGeometry(2.2,9,7),leaf);
      crown.position.set(x,5.8,p.z); crown.castShadow=true; scene.add(crown);
      collisionBoxes.push({x,z:p.z,halfW:0.8,halfD:0.8,height:6});
    }
  });
}

function createProjectBuildings() {
  projectLocations.forEach(([x,z],index)=>{
    const project=projects[index];
    const h=38+[4,2,5,3,4,3,5,2,4,6][index];
    const w=16+[1,0,2,-1,1,0,2,-1,1,3][index];
    const d=15+[1,0,2,-1,1,0,2,-1,1,2][index];
    const group=new THREE.Group(); group.position.set(x,0,z); scene.add(group);
    const shell=mat([0x788ba7,0x8d837c,0x71889a,0x95867c,0x7d879f][index%5],0.38,{metalness:0.48});
    box(w,h,d,shell,0,h/2,0,group);
    const trim=mat([0xd3b27f,0x86bdc7,0xb19ac8,0xd79a82,0x89bfa1][index%5],0.32,{metalness:0.68,emissive:[0xd3b27f,0x86bdc7,0xb19ac8,0xd79a82,0x89bfa1][index%5],emissiveIntensity:0.32});
    box(w+0.18,0.24,d+0.18,trim,0,h*0.72,0,group);
    box(w*0.82,0.22,d*0.82,mat(0x303640,0.4,{metalness:0.7}),0,h+0.11,0,group);
    box(w*0.36,1.1,d*0.36,trim,0,h+0.7,0,group);
    const beacon=new THREE.Mesh(new THREE.SphereGeometry(0.42,12,8),new THREE.MeshBasicMaterial({color:0xffdfad}));
    beacon.position.set(0,h+1.5,0); group.add(beacon);
    addProjectSign(group,project.name,w,h);
    addProjectWindows(group,w,d,h,index);
    collisionBoxes.push({x,z,halfW:w*0.58,halfD:d*0.58,height:h});
    projectSites.push({project,index,position:new THREE.Vector3(x,h+2,z),group,beacon,height:h,radius:24});
  });
}

function addProjectSign(group,name,w,h) {
  const canvas=document.createElement("canvas"); canvas.width=512; canvas.height=128;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="rgba(20,24,31,0.92)"; ctx.fillRect(0,0,512,128);
  ctx.strokeStyle="#d8ad72"; ctx.lineWidth=6; ctx.strokeRect(8,8,496,112);
  ctx.fillStyle="#f3eadc"; ctx.font="700 52px Arial"; ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.fillText(name.toUpperCase(),256,64);
  const texture=new THREE.CanvasTexture(canvas);
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w*0.78,13),3.25),new THREE.MeshBasicMaterial({map:texture,transparent:true}));
  sign.position.set(0,h*0.58,-(15/2)-0.08); group.add(sign);
}

function addProjectWindows(group,w,d,h,index) {
  const winMat=new THREE.MeshStandardMaterial({color:0xffdda0,emissive:0xe7a85d,emissiveIntensity:0.72,roughness:0.38,metalness:0.18});
  const count=Math.max(3,Math.floor(w/3));
  for(let floor=3;floor<h-3;floor+=5){
    for(let col=0;col<count;col++){
      if((floor+col+index)%5===0) continue;
      const x=-w/2+(col+0.5)*w/count;
      box(1.4,2.1,0.08,winMat,x,floor,-d/2-0.04,group);
      box(1.4,2.1,0.08,winMat,x,floor,d/2+0.04,group);
    }
  }
}

function createStars() {
  const positions=[];
  for(let i=0;i<600;i++) positions.push((Math.random()-0.5)*900,20+Math.random()*170,(Math.random()-0.5)*900);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  stars=new THREE.Points(geometry,new THREE.PointsMaterial({color:0xe9dfc8,size:0.24,transparent:true,opacity:0.45}));
  scene.add(stars);
}

function createUfo() {
  ufo=new THREE.Group();
  ufo.position.copy(saucer.position);
  scene.add(ufo);
  const hull=mat(0xbfc8d4,0.18,{metalness:0.86});
  const trim=mat(0xb9c7e4,0.25,{metalness:0.78,emissive:0x5d8fe3,emissiveIntensity:0.42});
  const canopy=mat(0x34415f,0.18,{metalness:0.7,emissive:0x101c3a,emissiveIntensity:0.14});

  const body=new THREE.Mesh(new THREE.SphereGeometry(1,64,32),hull);
  body.scale.set(2.15,0.34,1.62);
  body.castShadow=true;
  ufo.add(body);

  const ring=new THREE.Mesh(new THREE.TorusGeometry(1.78,0.085,10,64),trim);
  ring.rotation.x=Math.PI/2;
  ring.position.y=-0.015;
  ufo.add(ring);

  const dome=new THREE.Mesh(
    new THREE.SphereGeometry(0.83,32,20,0,Math.PI*2,0,Math.PI/2),
    canopy
  );
  dome.position.y=0.18;
  dome.castShadow=true;
  ufo.add(dome);

  const domeRing=new THREE.Mesh(new THREE.TorusGeometry(0.82,0.035,8,40),trim);
  domeRing.rotation.x=Math.PI/2;
  domeRing.position.y=0.19;
  ufo.add(domeRing);

  for(let i=0;i<8;i++){
    const angle=i/8*Math.PI*2;
    const light=new THREE.Mesh(
      new THREE.SphereGeometry(0.105,12,8),
      i%2===0
        ? new THREE.MeshBasicMaterial({color:0xffe6c6})
        : trim
    );
    light.position.set(Math.cos(angle)*1.77,-0.015,Math.sin(angle)*1.33);
    light.scale.y=0.68;
    ufo.add(light);
  }

  const nozzle=mat(0x706b61,0.25,{metalness:0.82});
  for(const x of [-0.82,0.82]){
    const engine=new THREE.Mesh(new THREE.CylinderGeometry(0.24,0.31,0.42,16),nozzle);
    engine.position.set(x,-0.2,-0.62);
    engine.rotation.x=Math.PI/2;
    ufo.add(engine);
  }

  for(const side of [-1,1]){
    const fin=new THREE.Mesh(new THREE.BoxGeometry(0.48,0.08,0.72),trim);
    fin.position.set(side*1.42,-0.22,-0.1);
    fin.rotation.z=side*0.12;
    fin.castShadow=true;
    ufo.add(fin);
  }

  const rimGlow=new THREE.Mesh(
    new THREE.TorusGeometry(1.82,0.055,8,48),
    new THREE.MeshBasicMaterial({color:0x8dbdff,transparent:true,opacity:0.72})
  );
  rimGlow.rotation.x=Math.PI/2;
  rimGlow.position.y=-0.31;
  ufo.add(rimGlow);

  const glow=new THREE.PointLight(0xff815c,22,12,2);
  glow.position.set(0,-0.35,-0.75);
  ufo.add(glow);
}

function createBeam() {
  beam=new THREE.Mesh(
    new THREE.CylinderGeometry(7,0.35,1,32,1,true),
    new THREE.MeshBasicMaterial({color:0xf1c27d,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending})
  );
  beam.visible=false; scene.add(beam);
  beamLight=new THREE.SpotLight(0xf1c27d,0,120,Math.PI/7,0.45,1.4);
  beamLight.castShadow=false; scene.add(beamLight); scene.add(beamLight.target);
}

function createActivity() {
  trafficRoot=new THREE.Group(); scene.add(trafficRoot);
  const aerialRoot=new THREE.Group(); scene.add(aerialRoot);
  for(let i=0;i<6;i++){
    const craft=new THREE.Group();
    craft.position.set(-380+(i*61)%760,48+(i%5)*14,-380+(i*83)%760);
    const body=new THREE.Mesh(new THREE.CapsuleGeometry(1.1,4.2,4,10),
      mat(i%3===0?0xd6ddd9:0x718c9a,0.16,{metalness:0.82,emissive:0x31556a,emissiveIntensity:0.18}));
    body.rotation.z=Math.PI/2;
    craft.add(body);
    for(const side of [-1,1]){
      const wing=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.18,3.2),mat(0xcbd4d4,0.2,{metalness:0.82}));
      wing.position.set(side*1.8,-0.05,0);
      craft.add(wing);
    }
    for(const z of [-0.9,0.9]){
      const glow=new THREE.Mesh(new THREE.SphereGeometry(0.12,8,6),
        new THREE.MeshBasicMaterial({color:i%2?0x73d4df:0xffd18a}));
      glow.position.set(0,-0.45,z);
      craft.add(glow);
    }
    aerialRoot.add(craft);
    cars.push({mesh:craft,vertical:false,direction:i%2?1:-1,speed:10+(i%4)*2,aerial:true});
  }
  const colors=[0x607d96,0xaf625c,0xb49a66,0x5d806f,0x77778d,0x78665a];
  for(let i=0;i<30;i++){
    const vertical=i%2===0;
    const road=[-280,-210,-140,-70,70,140,210,280][i%8];
    const lane=i%4<2?-3.8:3.8;
    const group=new THREE.Group();
    group.position.set(vertical?road+lane:-430+(i*43)%860,0.55,vertical?-430+(i*47)%860:road+lane);
    const body=new THREE.Mesh(new THREE.BoxGeometry(3.8,0.7,1.7),mat(colors[i%colors.length],0.32,{metalness:0.58}));
    body.castShadow=true; group.add(body);
    const roof=new THREE.Mesh(new THREE.BoxGeometry(1.9,0.48,1.42),mat(0x596477,0.28,{metalness:0.62}));
    roof.position.y=0.48; group.add(roof);
    for(const x of [-1.12,1.12]){
      for(const z of [-0.72,0.72]){
        const wheel=new THREE.Mesh(new THREE.CylinderGeometry(0.29,0.29,0.17,8),mat(0x17191f,0.88));
        wheel.position.set(x,-0.32,z); wheel.rotation.z=Math.PI/2; group.add(wheel);
      }
    }
    group.rotation.y=vertical?Math.PI/2:0;
    trafficRoot.add(group);
    cars.push({mesh:group,vertical,direction:i%3===0?-1:1,speed:7+(i%5)*1.8});
  }

  pedestrianRoot=new THREE.Group(); scene.add(pedestrianRoot);
  const shirt=[0xb05a50,0x557e96,0xb0975e,0x66826d,0x78678c];
  for(let i=0;i<16;i++){
    const group=new THREE.Group();
    const avenue=[-280,-210,-140,-70,70,140,210,280][i%8];
    group.position.set(avenue+(i%2?-9:9),1,-380+(i*47)%760);
    const body=new THREE.Mesh(new THREE.CapsuleGeometry(0.28,0.8,3,6),mat(shirt[i%shirt.length],0.82));
    body.castShadow=true; group.add(body);
    const head=new THREE.Mesh(new THREE.SphereGeometry(0.22,8,6),mat(0xbda58b,0.78));
    head.position.y=0.92; group.add(head);
    pedestrianRoot.add(group);
    pedestrians.push({mesh:group,direction:i%2?1:-1,speed:0.6+(i%4)*0.14});
  }
}

function createChallenges() {
  const gatePoints=[
    new THREE.Vector3(-70,28,-40),new THREE.Vector3(0,34,20),new THREE.Vector3(70,42,75),
    new THREE.Vector3(160,48,20),new THREE.Vector3(210,52,120)
  ];
  gatePoints.forEach((point,i)=>{
    const group=new THREE.Group(); group.position.copy(point);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(6.5,0.18,8,36),new THREE.MeshBasicMaterial({color:i%2?0x75a9c7:0xd8ad72}));
    group.add(ring); scene.add(group);
    gates.push({mesh:group,point:point.clone(),reached:false});
  });
  [
    {name:"Crown Plaza",point:new THREE.Vector3(0,8,20)},
    {name:"West Beach",point:new THREE.Vector3(-250,8,390)},
    {name:"Industrial Works",point:new THREE.Vector3(-220,8,220)},
    {name:"North Observatory",point:new THREE.Vector3(220,30,-390)}
  ].forEach((landmark,i)=>{
    const marker=new THREE.Mesh(new THREE.OctahedronGeometry(1.5),new THREE.MeshBasicMaterial({color:i%2?0x62bba1:0xb19ac8}));
    marker.position.copy(landmark.point); scene.add(marker);
    landmarks.push({...landmark,mesh:marker,reached:false});
  });
}

function setupUI() {
  document.querySelector("#start-flying").addEventListener("click",()=>{
    intro.classList.add("is-away"); toast("Flight controls active");
  });
  document.querySelector("#home-button").addEventListener("click",(event)=>{
    event.preventDefault(); returnToStart();
  });
  document.querySelector("#camera-button").addEventListener("click",toggleCamera);
  document.querySelector("#pause-button").addEventListener("click",togglePause);
  document.querySelector("#resume-button").addEventListener("click",togglePause);
  document.querySelector("#beam-prompt").addEventListener("click",toggleBeam);
  document.querySelector("#release-beam").addEventListener("click",toggleBeam);
  document.querySelector("#expand-project").addEventListener("click",()=>{
    if(state.beam) openProject(state.beam);
  });
  document.querySelectorAll("[data-section]").forEach(button=>{
    button.addEventListener("click",()=>openSection(button.dataset.section));
  });
  document.querySelector("#open-challenges").addEventListener("click",()=>{
    document.querySelector("#challenge-panel").hidden=false;
  });
  document.querySelector("#close-challenges").addEventListener("click",()=>{
    document.querySelector("#challenge-panel").hidden=true;
  });
  document.querySelectorAll("[data-challenge]").forEach(button=>{
    button.addEventListener("click",()=>startChallenge(button.dataset.challenge));
  });
  document.querySelector("#restart-challenge").addEventListener("click",()=>{
    if(state.challenge) startChallenge(state.challenge);
  });
  document.querySelectorAll("[data-close]").forEach(button=>button.addEventListener("click",()=>{
    button.closest("dialog").close();
  }));
  document.querySelectorAll("[data-control]").forEach(button=>{
    button.addEventListener("pointerdown",(event)=>{
      event.preventDefault(); pressed.add(button.dataset.control);
    });
    const release=()=>pressed.delete(button.dataset.control);
    button.addEventListener("pointerup",release);
    button.addEventListener("pointercancel",release);
  });
  document.querySelector("#touch-beam").addEventListener("click",toggleBeam);
  window.addEventListener("keydown",keydown);
  window.addEventListener("keyup",keyup);
  window.addEventListener("resize",resize);
  document.querySelector("#sound-button").addEventListener("click",()=>toast("Flight audio remains off"));
}

function keydown(event){
  const key=event.key.toLowerCase();
  const controls={w:"forward",s:"reverse",a:"left",d:"right",arrowleft:"turn-left",arrowright:"turn-right"," ":"ascend",control:"descend",shift:"boost"};
  if(controls[key]){
    event.preventDefault();
    pressed.add(controls[key]);
  }
  if(key==="e"&&!event.repeat) toggleBeam();
  if(key==="c"&&!event.repeat) toggleCamera();
  if(key==="escape") togglePause();
}

function keyup(event){
  const key=event.key.toLowerCase();
  const controls={w:"forward",s:"reverse",a:"left",d:"right",arrowleft:"turn-left",arrowright:"turn-right"," ":"ascend",control:"descend",shift:"boost"};
  if(controls[key]) pressed.delete(controls[key]);
}

function animate() {
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),0.1);
  state.time+=dt;
  if(!state.paused&&!document.querySelector("#info-dialog").open&&!document.querySelector("#project-dialog").open){
    updateSaucer(dt);
    updateWorld(dt);
    updateNearby();
    updateBeam(dt);
    updateChallenge();
  }
  projectSites.forEach(site=>{
    if(site.beacon) site.beacon.scale.setScalar(0.95+Math.sin(state.time*2.4+site.index)*0.12);
  });
  renderer.render(scene,camera);
  updateStatus();
}

function updateSaucer(dt) {
  const forwardInput=(pressed.has("forward")?1:0)-(pressed.has("reverse")?1:0);
  const strafeInput=(pressed.has("right")?1:0)-(pressed.has("left")?1:0);
  const turnInput=(pressed.has("turn-right")?1:0)-(pressed.has("turn-left")?1:0);
  const vertical=(pressed.has("ascend")?1:0)-(pressed.has("descend")?1:0);
  const boosting=pressed.has("boost")&&(forwardInput!==0||strafeInput!==0);

  forward.set(Math.sin(saucer.yaw),0,Math.cos(saucer.yaw));
  strafe.set(Math.cos(saucer.yaw),0,-Math.sin(saucer.yaw));
  saucer.velocity.addScaledVector(forward,forwardInput*(boosting?34:20)*dt);
  saucer.velocity.addScaledVector(strafe,strafeInput*(boosting?28:16)*dt);
  saucer.velocity.y+=vertical*(boosting?18:12)*dt;
  saucer.yaw+=turnInput*(boosting?1.35:1.05)*dt;
  saucer.velocity.multiplyScalar(Math.exp(-0.82*dt));
  const limit=boosting?48:30;
  const horizontal=Math.hypot(saucer.velocity.x,saucer.velocity.z);
  if(horizontal>limit){
    saucer.velocity.x*=limit/horizontal;
    saucer.velocity.z*=limit/horizontal;
  }
  saucer.velocity.y=THREE.MathUtils.clamp(saucer.velocity.y,-16,16);
  saucer.position.addScaledVector(saucer.velocity,dt);
  saucer.position.x=THREE.MathUtils.clamp(saucer.position.x,-430,430);
  saucer.position.z=THREE.MathUtils.clamp(saucer.position.z,-430,430);
  saucer.position.y=THREE.MathUtils.clamp(saucer.position.y,3,180);

  for(const box of collisionBoxes){
    if(saucer.position.y>box.height+3) continue;
    const dx=THREE.MathUtils.clamp(saucer.position.x,box.x-box.halfW,box.x+box.halfW)-saucer.position.x;
    const dz=THREE.MathUtils.clamp(saucer.position.z,box.z-box.halfD,box.z+box.halfD)-saucer.position.z;
    if(dx*dx+dz*dz<1.2){
      saucer.velocity.x*=-0.2;
      saucer.velocity.z*=-0.2;
    }
  }
  saucer.speed=Math.hypot(saucer.velocity.x,saucer.velocity.z);
  ufo.position.copy(saucer.position);
  ufo.position.y+=Math.sin(state.time*4)*0.2;
  ufo.rotation.y=saucer.yaw;
  ufo.rotation.z=THREE.MathUtils.clamp(-strafeInput*0.16-saucer.velocity.x*0.008,-0.28,0.28);
  ufo.rotation.x=THREE.MathUtils.clamp(forwardInput*-0.08-saucer.velocity.z*0.004,-0.16,0.16);

  if(state.cameraMode==="first"){
    camera.position.lerp(saucer.position.clone().add(new THREE.Vector3(0,1.4,0)),1-Math.exp(-8*dt));
    const look=saucer.position.clone().add(new THREE.Vector3(Math.sin(saucer.yaw)*30,1.4,Math.cos(saucer.yaw)*30));
    camera.lookAt(look);
  }else{
    const distance=14+Math.min(saucer.speed*0.1,5);
    const offset=new THREE.Vector3(0,7.5,-distance).applyAxisAngle(new THREE.Vector3(0,1,0),saucer.yaw);
    const target=saucer.position.clone().add(offset);
    camera.position.lerp(target,1-Math.exp(-3*dt));
    const look=saucer.position.clone().add(new THREE.Vector3(Math.sin(saucer.yaw)*10,-1.2,Math.cos(saucer.yaw)*10));
    camera.lookAt(look);
  }
}

function updateWorld(dt) {
  cars.forEach(car=>{
    if(car.aerial){
      car.mesh.position.x+=car.direction*car.speed*dt;
      car.mesh.position.y+=Math.sin(state.time*0.8+car.mesh.position.x*0.01)*0.003;
      car.mesh.rotation.y=car.direction>0?Math.PI/2:-Math.PI/2;
      if(car.mesh.position.x>430) car.mesh.position.x=-430;
      if(car.mesh.position.x<-430) car.mesh.position.x=430;
      return;
    }
    if(car.vertical){
      car.mesh.position.z+=car.direction*car.speed*dt;
      if(car.mesh.position.z>430) car.mesh.position.z=-430;
      if(car.mesh.position.z<-430) car.mesh.position.z=430;
    }else{
      car.mesh.position.x+=car.direction*car.speed*dt;
      if(car.mesh.position.x>430) car.mesh.position.x=-430;
      if(car.mesh.position.x<-430) car.mesh.position.x=430;
    }
  });
  pedestrians.forEach(p=>{
    p.mesh.position.z+=p.direction*p.speed*dt;
    p.mesh.rotation.y=p.direction>0?0:Math.PI;
    if(p.mesh.position.z>390)p.mesh.position.z=-390;
    if(p.mesh.position.z<-390)p.mesh.position.z=390;
  });
  if(water){
    const pos=water.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i), y=pos.getY(i);
      pos.setZ(i,Math.sin(x*0.09+state.time*0.8)*0.38+Math.cos(y*0.11+state.time*0.55)*0.18);
    }
    pos.needsUpdate=true;
  }
  if(stars) stars.rotation.y+=dt*0.0008;
  const phase=(state.time*0.008+0.18)%1;
  const angle=phase*Math.PI*2;
  sun.position.set(Math.cos(angle)*260,Math.max(20,Math.sin(angle)*260),Math.sin(angle)*220);
  sun.intensity=THREE.MathUtils.clamp(Math.sin(angle)+0.42,0.18,3.2);
  fill.intensity=THREE.MathUtils.clamp(1.05+Math.sin(angle)*0.65,0.35,1.7);
}

function updateNearby() {
  let nearest=null, nearestDistance=Infinity;
  projectSites.forEach(site=>{
    const horizontal=Math.hypot(saucer.position.x-site.position.x,saucer.position.z-site.position.z);
    const altitude=saucer.position.y-site.height;
    if(horizontal<site.radius&&altitude>5&&altitude<80&&horizontal<nearestDistance){
      nearest=site; nearestDistance=horizontal;
    }
  });
  if(nearest!==state.nearby){
    state.nearby=nearest;
  }
  beamPrompt.hidden=!state.nearby||!!state.beam;
  if(state.nearby) document.querySelector("#prompt-name").textContent=state.nearby.project.name;
  document.querySelector("#target-name").textContent=state.nearby?state.nearby.project.name.toUpperCase(): "SEARCHING";
}

function updateBeam(dt) {
  if(!state.beam){
    beam.visible=false; beamLight.intensity=0; beamPanel.hidden=true; return;
  }
  state.beamProgress=Math.min(1,state.beamProgress+dt/1.3);
  const roof=state.beam.height+1.8;
  const top=saucer.position.y-1.2;
  const length=Math.max(1,top-roof);
  beam.visible=true;
  beam.position.set(state.beam.position.x,roof+length/2,state.beam.position.z);
  beam.scale.set(1,length,1);
  beam.material.opacity=(0.08+Math.sin(state.time*5)*0.012)*state.beamProgress;
  beamLight.position.set(state.beam.position.x,top,state.beam.position.z);
  beamLight.target.position.set(state.beam.position.x,roof,state.beam.position.z);
  beamLight.intensity=state.beamProgress*220;
  if(state.beamProgress>0.75) beamPanel.hidden=false;
}

function toggleBeam() {
  if(state.beam){
    state.beam=null; state.beamProgress=0; beamPanel.hidden=true;
    return;
  }
  if(!state.nearby){ toast("Fly above a project tower"); return; }
  state.beam=state.nearby; state.beamProgress=0;
  document.querySelector("#beam-name").textContent=state.beam.project.name;
  document.querySelector("#visit-project").href=state.beam.project.url;
  toast(`Tractor lock acquired: ${state.beam.project.name}`);
  if(state.challenge==="tractor"&&!state.tractorTargets.has(state.beam.project.name)){
    state.tractorTargets.add(state.beam.project.name);
    state.challengeProgress=state.tractorTargets.size;
    updateChallengeProgress();
    if(state.challengeProgress>=3) completeChallenge();
  }
}

function updateChallenge() {
  if(state.challenge==="flight"){
    const gate=gates[state.challengeProgress];
    if(gate&&!gate.reached&&saucer.position.distanceTo(gate.point)<9){
      gate.reached=true; gate.mesh.visible=false;
      state.challengeProgress++; updateChallengeProgress();
      if(state.challengeProgress>=gates.length) completeChallenge();
    }
  }
  if(state.challenge==="landmarks"){
    landmarks.forEach(landmark=>{
      if(!landmark.reached&&saucer.position.distanceTo(landmark.point)<16){
        landmark.reached=true; landmark.mesh.visible=false;
        state.challengeProgress++; toast(`Landmark discovered: ${landmark.name}`);
        updateChallengeProgress();
        if(state.challengeProgress>=landmarks.length) completeChallenge();
      }
    });
  }
}

function startChallenge(type){
  state.challenge=type; state.challengeProgress=0; state.tractorTargets.clear();
  gates.forEach(g=>{g.reached=false;g.mesh.visible=true;});
  landmarks.forEach(l=>{l.reached=false;l.mesh.visible=true;});
  document.querySelector("#challenge-panel").hidden=false;
  document.querySelector("#restart-challenge").hidden=false;
  updateChallengeProgress();
  toast({
    flight:"Fly through 5 checkpoint gates",
    landmarks:"Discover 4 city landmarks",
    tractor:"Lock onto 3 project towers"
  }[type]);
}

function updateChallengeProgress(){
  const target=state.challenge==="flight"?5:state.challenge==="landmarks"?4:3;
  document.querySelector("#challenge-progress").textContent=
    `${state.challenge?state.challenge.toUpperCase(): "CHALLENGE"} · ${state.challengeProgress} / ${target}`;
}

function completeChallenge(){
  document.querySelector("#challenge-progress").textContent="CHALLENGE COMPLETE";
  toast("Challenge complete");
}

function openSection(section){
  const content={
    about:{kicker:"PORTFOLIO · ABOUT",title:"Keegan Rake",description:"Creative developer building polished browser games and interactive web experiences with HTML, CSS, JavaScript, and 3D web graphics."},
    projects:{kicker:"PORTFOLIO · PROJECTS",title:"10 Live Projects",description:"Explore ten deployed projects from Hangman and Bible to arcade games, utilities, image search, weather, and calculators."},
    skills:{kicker:"PORTFOLIO · SKILLS",title:"Development & Creative Skills",description:"Front-end development, browser games, responsive interfaces, 3D web graphics, creative design, testing, and deployment.",skills:true},
    experience:{kicker:"PORTFOLIO · EXPERIENCE",title:"Build. Test. Iterate.",description:"Hands-on experience delivering complete browser projects, visual systems, game logic, state management, responsive layouts, and live deployment."},
    contact:{kicker:"PORTFOLIO · CONTACT",title:"View the Work",description:"Explore source code, project history, and deployed experiments on GitHub.",link:"https://github.com/krake30"}
  }[section];
  document.querySelector("#info-kicker").textContent=content.kicker;
  document.querySelector("#info-title").textContent=content.title;
  document.querySelector("#info-description").textContent=content.description;
  document.querySelector("#info-skills").hidden=!content.skills;
  const link=document.querySelector("#info-link");
  link.hidden=!content.link;
  if(content.link) link.href=content.link;
  document.querySelector("#info-dialog").showModal();
}

function openProject(site){
  document.querySelector("#project-kicker").textContent=`LIVE PROJECT · ${String(site.index+1).padStart(2,"0")}`;
  document.querySelector("#project-title").textContent=site.project.name;
  document.querySelector("#project-description").textContent=site.project.description;
  document.querySelector("#project-link").href=site.project.url;
  document.querySelector("#project-frame").src=site.project.url;
  document.querySelector("#project-dialog").showModal();
}

function toggleCamera(){
  state.cameraMode=state.cameraMode==="third"?"first":"third";
  toast(`${state.cameraMode==="first"?"Cockpit":"Chase"} camera`);
}

function togglePause(){
  const dialogOpen=document.querySelector("#info-dialog").open||document.querySelector("#project-dialog").open;
  if(dialogOpen) return;
  state.paused=!state.paused;
  document.querySelector("#pause").hidden=!state.paused;
  pressed.clear();
}

function returnToStart(){
  saucer.position.copy(start);
  saucer.velocity.set(0,0,0);
  saucer.yaw=0;
  state.beam=null;
  toast("Returned to the starting district");
}

function toast(message){
  document.querySelector("#toast-text").textContent=message;
  const toastElement=document.querySelector("#toast");
  toastElement.classList.add("is-visible");
  state.toastTimer=3.2;
  clearTimeout(toast.timeout);
  toast.timeout=setTimeout(()=>toastElement.classList.remove("is-visible"),3200);
}

function updateStatus(){
  document.querySelector("#speed").textContent=String(Math.round(saucer.speed*3.6)).padStart(3,"0");
  document.querySelector("#coordinates").textContent=
    `${String(Math.round(saucer.position.x+500)).padStart(3,"0")} · ${String(Math.round(saucer.position.z+500)).padStart(3,"0")}`;
  document.querySelector("#district-name").textContent=getDistrict(saucer.position.x,saucer.position.z);
  drawMiniMap();
}

function getDistrict(x,z){
  if(z>365)return "WATERFRONT";
  if(z<-300)return "NORTH RIDGE";
  if(x<-150&&z>150)return "INDUSTRIAL";
  if(x<-150)return "WEST RESIDENTIAL";
  if(x>150&&z>150)return "EAST COMMERCIAL";
  if(x>150)return "CORPORATE";
  if(Math.abs(x)<155&&Math.abs(z)<155)return "DOWNTOWN";
  return "CITY CENTER";
}

function drawMiniMap(){
  const ctx=mapContext,w=miniMap.width,h=miniMap.height;
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle="rgba(12,18,28,0.82)"; ctx.fillRect(0,0,w,h);
  ctx.strokeStyle="rgba(216,173,114,0.16)";
  ctx.lineWidth=2;
  for(let i=-400;i<=400;i+=70){
    ctx.beginPath();ctx.moveTo(w/2+i*0.22,0);ctx.lineTo(w/2+i*0.22,h);ctx.stroke();
    ctx.beginPath();ctx.moveTo(0,h/2+i*0.16);ctx.lineTo(w,h/2+i*0.16);ctx.stroke();
  }
  projectLocations.forEach((p,i)=>{
    ctx.fillStyle=`#${[0xd8ad72,0x86bdc7,0xb19ac8,0xd79a82,0x89bfa1][i%5].toString(16).padStart(6,"0")}`;
    ctx.beginPath();ctx.arc(w/2+p[0]*0.22,h/2+p[1]*0.16,2.5,0,Math.PI*2);ctx.fill();
  });
  ctx.fillStyle="#f4eee2";
  ctx.beginPath();ctx.arc(w/2+saucer.position.x*0.22,h/2+saucer.position.z*0.16,3.5,0,Math.PI*2);ctx.fill();
}

function resize(){
  if(!camera||!renderer)return;
  camera.aspect=innerWidth/innerHeight;
  camera.fov=innerWidth<650?68:58;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
}
