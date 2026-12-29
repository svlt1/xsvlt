import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {retroPass} from './folioretro.js'
const $=q=>document.querySelector(q),V=(...v)=>new T.Vector3(...v)
const canvas=$('#model'),art=$('#art'),hero=$('#hero'),pause=$('#pause')
$('#year').textContent=new Date().getFullYear()
let feedback
$('#copy').onclick=async()=>{
  let copied=false
  try{await navigator.clipboard.writeText('@xsvlt');copied=true}catch{
    const input=document.createElement('textarea')
    input.value='@xsvlt';input.style='position:fixed;top:0;opacity:0'
    document.body.append(input);input.select()
    try{copied=document.execCommand('copy')}catch{}
    input.remove();$('#copy').focus()
  }
  clearTimeout(feedback)
  $('#copied').textContent=copied?'Скопировано':'Ник для копирования — @xsvlt'
  $('#copy').classList.toggle('ok',copied)
  feedback=setTimeout(()=>{$('#copied').textContent='Telegram';$('#copy').classList.remove('ok')},1900)
}
let renderer,active,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,dirty=true
let yaw=0,grab=null,last=0,ready=false
const scenes={}
try{
  renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false,preserveDrawingBuffer:true})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.setPixelRatio(Math.min(1.5,devicePixelRatio))
}catch{pause.hidden=true;canvas.style.cursor='auto'}
function resize(){
  if(!renderer)return
  renderer.setSize(art.clientWidth,art.clientHeight,false)
  dirty=true
}
new ResizeObserver(resize).observe(art)
resize()
function updateButton(){
  pause.classList.toggle('paused',paused)
  pause.title=paused?'Продолжить':'Пауза'
  pause.setAttribute('aria-label',pause.title)
}
updateButton()
pause.onclick=()=>{paused=!paused;updateButton()}
canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  canvas.setPointerCapture(e.pointerId)
  grab={x:e.clientX,angle:yaw}
}
canvas.onpointermove=e=>{
  if(!grab||!e.isPrimary)return
  yaw=T.MathUtils.clamp(grab.angle+(grab.x-e.clientX)/art.clientWidth*2,-.68,.78)
  dirty=true
}
canvas.onlostpointercapture=()=>{grab=null}
canvas.ondblclick=()=>{yaw=0;dirty=true}
async function loadScene(name){
  const desk=name==='desk',scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.012,25)
  const file=desk?'AfterHours':'HalfAwake',loader=new GLTFLoader()
  const g=window.MODELS?await loader.parseAsync(Uint8Array.from(atob(window.MODELS[file]),c=>c.charCodeAt(0)).buffer,''):await loader.loadAsync('./assets/'+file+'.glb')
  scene.add(g.scene)
  g.scene.traverse(o=>{if(o.isMesh){o.castShadow=o.name!=='Screen';o.receiveShadow=true}})
  if(desk){
    const key=new T.DirectionalLight(0xffead5,2.52);key.position.set(-2.2,3,3.54)
    key.castShadow=true;key.shadow.mapSize.set(1024,1024)
    key.target.position.set(0,1.14,.18)
    Object.assign(key.shadow.camera,{left:-.57,right:.57,bottom:-.57,top:.57,near:1,far:9})
    key.shadow.normalBias=.0013;key.shadow.bias=-.00014
    const rim=new T.DirectionalLight(0xd2ffe6,4.85);rim.position.set(.9,1.6,-2.61)
    const glow=new T.PointLight(0xbde7ff,.148,.9);glow.position.set(0,.94,.46)
    scene.add(key,key.target,rim,glow,new T.HemisphereLight(0xe4eeff,0xded7dd,1.4))
  }else{
    camera.up.set(0,0,1)
    const key=new T.SpotLight(0xffedd7,3.74,2.18,.896,.93,2)
    key.position.set(.254,.922,-1.046)
    key.target.position.set(-.062,.019,-1.187)
    key.castShadow=true;key.shadow.mapSize.set(1024,1024)
    Object.assign(key.shadow.camera,{near:.15,far:2.2})
    key.shadow.bias=-.00027;key.shadow.normalBias=.0011;key.shadow.radius=3.45
    const soft=new T.DirectionalLight(0xffefe0,.31);soft.position.set(1,3,-2)
    const rim=new T.DirectionalLight(0xb7e6da,.92);rim.position.set(-2,.81,1)
    scene.add(key,key.target,rim,soft,new T.HemisphereLight(0xbcc9ed,0x948eab,.49))
  }
  const mixer=new T.AnimationMixer(g.scene)
  for(const clip of g.animations)mixer.clipAction(clip).play()
  const render=retroPass(renderer,name,new URLSearchParams('pixels=215'),true)
  return dt=>{
    mixer.update(dt)
    camera.aspect=art.clientWidth/art.clientHeight;camera.updateProjectionMatrix()
    const wide=hero.dataset.scene==='work'
    const focus=wide?V(0,1.008,.24):desk?V(0,1.184,.162):V(.007,0,-1.071)
    const offset=desk?(wide?V(-1.106,.394,1.073):V(-.318,.002,.662)).applyAxisAngle(V(0,1,0),yaw):V(.007,camera.aspect<1.46?1.54:1.414,.024).applyAxisAngle(V(0,0,1),yaw*.72)
    camera.position.copy(focus).add(offset);camera.lookAt(focus)
    render(scene,camera,0)
  }
}
function tick(t){
  requestAnimationFrame(tick)
  if(document.hidden||!active||(!dirty&&(paused||t-last<40)))return
  active(paused?0:Math.min(.08,(t-last)/1000))
  last=t;dirty=false
  if(!ready){art.classList.add('live');ready=true}
}
requestAnimationFrame(tick)
async function showScene(name){
  if(hero.dataset.scene===name&&active)return
  active=null;ready=false;dirty=true;yaw=0
  art.classList.remove('live')
  hero.dataset.scene=name
  canvas.setAttribute('aria-label',name!=='couch'?'3D-портрет за ноутбуком':'3D-портрет на диване')
  if(!renderer)return
  try{
    const key=name==='work'?'desk':name
    const draw=await(scenes[key]??=loadScene(key))
    if(hero.dataset.scene===name){active=draw;pause.hidden=false}
  }catch{delete scenes[name];if(hero.dataset.scene===name)pause.hidden=true}
}
$('#swap').onclick=()=>showScene(({desk:'couch',couch:'work',work:'desk'})[hero.dataset.scene])
const nav=[...document.querySelectorAll('[data-page]')]
function navigate(){
  const page=nav.find(a=>a.hash===location.hash)?.dataset.page||'home'
  for(const a of nav){
    const on=a.dataset.page===page
    document.getElementById(a.dataset.page).hidden=!on
    if(on)a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  }
  showScene(page==='about'?'couch':page==='projects'?'work':'desk')
}
for(const a of nav)a.onclick=e=>{
  if(e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return
  e.preventDefault()
  if(location.hash!==a.hash)history.pushState(null,'',a.hash)
  navigate()
}
addEventListener('popstate',navigate)
navigate()
