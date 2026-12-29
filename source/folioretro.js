import * as T from 'three'

// One low-resolution 3D pass and a nearest-neighbour resolve in display space.
// Transparency is kept intact for embedding over a site's own background.
export function retroPass(renderer, family, params, embed){
 const desk=family==='desk'
 const button=document.querySelector('#retro')
 const ru=navigator.language.startsWith('ru')||!desk
 let active=!['off','0','hd'].includes(params.get('fx'))
 const override=Number(params.get('pixels'))
 const target=new T.WebGLRenderTarget(1,1,{
   minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,
   colorSpace:T.SRGBColorSpace,depthBuffer:true,stencilBuffer:false
 })
 const uniforms={frame:{value:target.texture}, grid:{value:new T.Vector2()},amt:{value:desk?.93:1.04}}
 const screen=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const material=new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,blending:T.NoBlending,toneMapped:false,
  vertexShader:`
    varying vec2 tex;
    void main(){ tex=uv; gl_Position=vec4(position.xy,0.,1.); }
  `,
  fragmentShader:`
    uniform sampler2D frame;
    uniform vec2 grid;
    uniform float amt;
    varying vec2 tex;
    float hash(vec2 p){
      vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    void main(){
      vec2 cell=floor(tex*grid);
      vec2 uv=(cell+0.5)/grid;
      vec4 raw=texture2D(frame,uv);
      if(raw.a<0.01){gl_FragColor=vec4(0.);return;}
      vec3 col=linearToOutputTexel(vec4(raw.rgb/raw.a,1.)).rgb;
      vec2 dv=1./grid;
      vec4 sum=texture2D(frame,uv+vec2(dv.x,0.))+texture2D(frame,uv-vec2(dv.x,0.))
              +texture2D(frame,uv+vec2(0.,dv.y))+texture2D(frame,uv-vec2(0.,dv.y));
      vec3 around=linearToOutputTexel(vec4(sum.rgb/max(sum.a,.0001),1.)).rgb;
      col+=.39*clamp(col-around,vec3(-.14),vec3(.14));
      float lum=dot(col,vec3(.264,.636,.100));
      float shade=1.-smoothstep(.15,.83,lum);
      col=mix(vec3(lum),col,.78);
      // Green-grey shadows, muted amber midtones, roll off bright highlights.
      col*=mix(vec3(.94,.94,.87),vec3(.927,.988,.877),shade);
      col+=vec3(.003,.013,-.009)*shade;
      col=(col-vec3(.139))*1.123+vec3(.115);
      col-=vec3(.055,.058,.045)*smoothstep(.55,1.,lum);
      vec2 rad=uv-.5;
      col*=1.-.26*dot(rad,rad);
      float block=hash(floor(cell/2.0))-.5;
      float coarse=hash(floor(cell/5.0)+117.)-.5;
      float fine=hash(cell)-.5;
      float checker=mod(cell.x+cell.y,2.)-.5;
      float d=(.030*fine+.014*block+.014*coarse+.004*checker);
      d*=.38+.62*smoothstep(.03,.24,lum);
      col+=amt*vec3(d);
      col+=(hash(cell+36.)-.5)*vec3(.006,.009,.011);
      vec3 levels=vec3(39.,47.,39.);
      col=floor(max(vec3(.0),col)*levels+.5)/levels;
      gl_FragColor=vec4(clamp(col,0.,1.)*raw.a,raw.a);
    }
  `
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
 quad.frustumCulled=false;screen.add(quad)
 const size=new T.Vector2()
 return function render(scene,camera,view){
  if(!active){renderer.render(scene,camera);return}
  renderer.getDrawingBufferSize(size)
  let count=override?T.MathUtils.clamp(override,96,800):(desk?[320,174,239]:[212,228,284])[view]
  const ratio=Math.min(1,count/Math.min(size.x,size.y),720/Math.max(size.x,size.y))
  const w=Math.round(size.x*ratio),h=Math.round(size.y*ratio)
  target.setSize(w*2,h*2)
  uniforms.grid.value.set(w,h)
  renderer.setRenderTarget(target)
  renderer.render(scene,camera)
  renderer.setRenderTarget(null)
  renderer.render(screen,lens)
 }
}
