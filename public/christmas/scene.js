import { sampleGreeting } from "./lettering.js";
import { performanceAt } from "./performance.js";

/* Native WebGL 1. All snow, ribbons, ornaments, reflections, the heart and the year
   are drawn live. The two sky textures contain only the landscape. No runtime libraries. */
export function createChristmasScene(canvas, onFailure, onTextureReady) {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: "default",
  });
  if (!gl) throw new Error("WebGL unavailable");
  const tau = Math.PI * 2;
  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
  function smooth(a, b, x) {
    const v = clamp((x - a) / (b - a));
    return v * v * (3 - 2 * v);
  }
  let state = 20261225;
  function random() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  function normal() {
    return Math.sqrt(-2 * Math.log(Math.max(0.00001, random()))) * Math.cos(tau * random());
  }
  function program(vertex, fragment) {
    const result = gl.createProgram();
    for (const [kind, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(result, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(result);
    if (!gl.getProgramParameter(result, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(result));
    return result;
  }
  function buffer(data) {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    return b;
  }
  const quad = buffer([-1, -1, 1, -1, -1, 1, 1, 1]);
  const auroraGeometry = `
    float auroraHem(float x,float drift){
      float fold=x*6.8+drift*.095;
      return .244+.063*sin(fold)+.034*sin(fold*2.35-drift*.13);
    }
    float skySpan(float aspect,float portrait){
      return mix(.70,1.,smoothstep(.45,1.78,aspect))-.20*portrait;
    }
  `;
  const sky = program(
    "attribute vec2 corner; varying vec2 uv; void main(){uv=corner*vec2(.5,-.5)+.5;gl_Position=vec4(corner,0,1);}",
    `precision highp float;
    varying vec2 uv; uniform sampler2D startPlate,fullPlate;
    uniform float seconds,drift,lit,angle,violet,horizon,aspect,quiet,shore,portrait;
    uniform float sinceImpact,yearWaterline,finale,heartPresence,heartPulse;
    ${auroraGeometry}
    // Aurora curtains have a narrow luminous hem and tall, slowly folding rays.
    vec3 curtain(vec2 p,float time,float purple){
      float hem=auroraHem(p.x,time);
      float height=hem-p.y;
      float veil=exp(-abs(height)*8.)*smoothstep(-.034,.018,height);
      float pleat=116.*p.x+4.5*sin(16.*p.x+time*.16)+height*8.;
      float strands=.5+.5*sin(pleat);
      float fibres=.5+.5*sin(3.7*pleat+height*18.);
      vec3 hue=mix(vec3(.055,.58,.48),vec3(.57,.18,.58),purple);
      return hue*(.065+.16*strands*strands+.032*fibres)*veil
          + hue*.13*exp(-abs(height)*75.);
    }
    void main(){
      vec2 p=uv;
      float skySide=1.-smoothstep(horizon-.012,horizon+.012,p.y);
      float altitude=clamp(1.-p.y/horizon,0.,1.);
      float shift=angle*.23;
      float pan=sin(shift)*.4;
      // Mirror the skyline at its edges so the landscape stays continuous during an orbit.
      float x=(p.x-.5)*skySpan(aspect,portrait)+.5+pan;
      x+=skySide*altitude*.025*(sin(drift*.15+p.y*6.)-sin(p.y*6.));
      x=1.-abs(mod(x,2.)-1.);
      float skyY=p.y/horizon;
      float waterY=(p.y-horizon)/(1.-horizon);
      float sway=sin(x*8.+drift*.19)*.011*altitude;
      float lake=clamp(waterY,0.,1.);
      float waves=sin(195.*p.y+seconds*.85+7.*x)+.55*sin(329.*p.y-seconds*.72+19.*x);
      float ripple=.0038*waves*lake;
      vec2 first=vec2(x+ripple,p.y<horizon ? skyY*.512+sway : .512+waterY*.488);
      vec2 last=vec2(x+ripple,p.y<horizon ? skyY*.551+sway : .551+waterY*.449);
      vec3 c=mix(texture2D(startPlate,first).rgb,texture2D(fullPlate,last).rgb,lit);
      // Preserve the dark water between the reflected curtains.
      float night=smoothstep(.35,.98,abs(sin(angle*.48)));
      c*=1.-.63*night;
      float cyan=max(0.,c.g-c.r*.85);
      c=mix(c,vec3(c.r+cyan*.98,c.g*.36,c.b*.78+cyan*.23),violet);
      vec2 curtainUV=vec2(x,skySide>.5 ? p.y : horizon-.77*lake+.012*waves);
      vec2 rear=vec2(curtainUV.x*.84+.24,curtainUV.y+.09);
      vec2 front=vec2(curtainUV.x-.12,curtainUV.y-.025);
      vec3 aurora=curtain(front,drift,violet)+.44*curtain(rear,-drift*.64,1.-violet);
      c+=aurora*mix(.23,1.,skySide)*(.9-.48*night);
      // Keep the centre legible while the outer curtains carry the colour.
      vec2 stage=vec2((p.x-.5)*max(.85,aspect),(p.y-shore+.23)*1.45);
      float stageShade=exp(-dot(stage,stage)*6.);
      float corners=length((p-.5)*vec2(1.18,.86));
      c*=1.-.26*stageShade-.20*smoothstep(.36,.73,corners);
      c+=vec3(.009,.018,.042)*skySide*smoothstep(.0,.65,skyY);
      // The same animated curtain reappears in the lake, broken up by capillary waves.
      float waterBand=sin(p.y*351.+x*17.+seconds*.92)*.5+.5;
      float waterDepth=smoothstep(0.,.6,lake);
      c+=vec3(.004,.019,.028)*pow(waterBand,5.)*waterDepth;
      c*=1.-.25*waterDepth*smoothstep(.69,1.,p.y);
      float rim=length(vec2((uv.x-.5)*aspect,(uv.y-shore)*6.8));
      float crest=fract(rim*3.8-seconds*.20);
      c+=mix(vec3(.035,.16,.20),vec3(.17,.06,.19),violet)
            *exp(-42.*min(crest,1.-crest))*exp(-rim*4.8)*lit;
      vec2 d=(uv-vec2(.5,shore))*vec2(aspect,1.);
      float caustic=exp(-d.x*d.x*71.-d.y*d.y*1700.);
      float gleam=.91+.09*cos(d.y*777.+sin(d.x*31.+seconds*.43));
      c+=mix(vec3(.025,.25,.35),vec3(.27,.10,.25),violet)*caustic*gleam*(.25+lit*.75);
      // A warm ripple travels outward from the landing point of the petal dust.
      if(sinceImpact>0. && sinceImpact<3.){
        vec2 impact=(uv-vec2(.5,yearWaterline))*vec2(aspect,4.4);
        float radial=length(impact);
        float fade=1.-smoothstep(.55,3.,sinceImpact);
        float lead=radial-.38*sinceImpact;
        float echo=lead+.105;
        float ring=exp(-abs(lead)*68.)+.37*exp(-abs(echo)*91.)*smoothstep(.24,.5,sinceImpact);
        float warm=fade*(ring*.74+exp(-radial*radial*46.-sinceImpact*3.)*.56);
        c+=vec3(.32,.147,.039)*warm*smoothstep(horizon,horizon+.08,uv.y);
      }
      float yearFocus=smoothstep(-.85,.32,sinceImpact)*(1.-smoothstep(3.7,5.,sinceImpact));
      c*=1.-.27*yearFocus*smoothstep(horizon,yearWaterline,uv.y);
      // Give the blossom a quieter sky and the letter a darker reading area.
      c *= 1. - quiet * (.12 + .52*smoothstep(.69,.94,uv.y));
      vec2 centre=(uv-vec2(.5,.5))*vec2(max(aspect,.92),1.);
      c*=1.-.60*finale*exp(-dot(centre,centre)*5.);
      vec2 blush=(uv-vec2(.5,shore+.045))*vec2(aspect,3.3);
      float reflectedLight=exp(-dot(blush,blush)*18.)*heartPresence;
      c+=vec3(.155,.037,.091)*reflectedLight*(.24+.42*heartPulse);
      gl_FragColor=vec4(c,1.);
    }`
  );
  function texture(unit, source) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([6, 17, 44, 255])
    );
    const upload = (img) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    };
    if (typeof source === "string") {
      const img = new Image();
      img.onload = () => {
        upload(img);
        onTextureReady();
      };
      img.onerror = onFailure;
      img.src = source;
    } else upload(source);
    return tex;
  }
  texture(0, "assets/waiting.webp");
  texture(1, "assets/lit.webp");

  // 4 × 4 sprite atlas. Each crystal has a hard, faceted centre within a soft halo.
  function atlas() {
    const sheet = document.createElement("canvas");
    sheet.width = sheet.height = 256;
    const ctx = sheet.getContext("2d");
    function glow(radius, stops) {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
      for (const [pos, alpha] of stops) g.addColorStop(pos, "rgba(255,255,255," + alpha + ")");
      ctx.fillStyle = g;
      ctx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
    }
    function line(x, y, u, v) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(u, v);
      ctx.stroke();
    }
    function shape(pts, color) {
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
    function star(n, r, inner) {
      const a = [];
      for (let i = 0; i < n * 2; i++) {
        const t = (i * Math.PI) / n - Math.PI / 2;
        const l = i % 2 ? inner : r;
        a.push([Math.cos(t) * l, Math.sin(t) * l]);
      }
      shape(a, "white");
    }
    for (let i = 0; i < 13; i++) {
      ctx.save();
      ctx.translate((i % 4) * 64 + 32, Math.floor(i / 4) * 64 + 32);
      ctx.fillStyle = ctx.strokeStyle = "white";
      ctx.lineCap = "round";
      if (i === 0) {
        glow(31, [
          [0, 1],
          [0.31, 1],
          [0.61, 0.8],
          [0.84, 0.29],
          [1, 0],
        ]);
      }
      if (i === 1) {
        glow(31, [
          [0, 1],
          [0.13, 1],
          [0.27, 0.61],
          [0.45, 0.2],
          [0.72, 0.07],
          [1, 0],
        ]);
      }
      if (i === 2 || i === 10) {
        glow(31, [
          [0, 1],
          [0.13, 0.94],
          [0.4, 0.29],
          [0.67, 0.12],
          [1, 0],
        ]);
        ctx.save();
        ctx.scale(1, 0.87);
        star(4, 30, 2.5);
        ctx.restore();
        ctx.rotate(Math.PI / 4);
        ctx.globalAlpha = 0.53;
        star(4, 14, 1.2);
      }
      if (i === 3) {
        glow(31, [
          [0, 0.62],
          [0.65, 0.16],
          [1, 0],
        ]);
        ctx.lineWidth = 2.1;
        for (let j = 0; j < 6; j++) {
          line(0, 0, 0, -25);
          for (const v of [11, 18]) {
            line(0, -v, -5, -v - 5);
            line(0, -v, 5, -v - 5);
          }
          ctx.rotate(tau / 6);
        }
      }
      if (i === 4) {
        glow(29, [
          [0, 0.65],
          [0.65, 0.18],
          [1, 0],
        ]);
        shape(
          [
            [0, -24],
            [13, -1],
            [0, 24],
            [-13, -1],
          ],
          "#8895a8"
        );
        shape(
          [
            [0, -24],
            [1, 1],
            [-13, -1],
          ],
          "white"
        );
        shape(
          [
            [1, 1],
            [13, -1],
            [0, 24],
          ],
          "#d1edff"
        );
      }
      if (i === 5) {
        glow(31, [
          [0, 0.7],
          [0.72, 0.11],
          [1, 0],
        ]);
        const g = ctx.createRadialGradient(-4, -6, 1, 0, 0, 16);
        g.addColorStop(0, "white");
        g.addColorStop(0.28, "#e1f6ff");
        g.addColorStop(0.6, "#7087a0");
        g.addColorStop(0.85, "#a4c5dc");
        g.addColorStop(1, "#eafaff");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, tau);
        ctx.fill();
      }
      if (i === 6) {
        glow(30, [
          [0, 0.23],
          [0.55, 0.13],
          [1, 0],
        ]);
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.ellipse(0, 0, 15, 21, 0.45, 0, tau);
        ctx.stroke();
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 21, -0.5, 0, tau);
        ctx.stroke();
      }
      if (i === 7) {
        glow(31, [
          [0, 0.52],
          [0.63, 0.15],
          [1, 0],
        ]);
        star(5, 22, 9);
      }
      if (i === 8) {
        shape(
          [
            [0, -19],
            [17, -9],
            [0, 2],
            [-17, -9],
          ],
          "#fff"
        );
        shape(
          [
            [-17, -9],
            [0, 2],
            [0, 21],
            [-17, 10],
          ],
          "#b5d8ec"
        );
        shape(
          [
            [0, 2],
            [17, -9],
            [17, 10],
            [0, 21],
          ],
          "#7895b7"
        );
      }
      if (i === 9) {
        glow(31, [
          [0, 1],
          [0.14, 0.93],
          [0.31, 0.53],
          [0.55, 0.18],
          [0.8, 0.045],
          [1, 0],
        ]);
      }
      if (i === 12) {
        // Each triangular face catches a different colour on the cut-glass topper.
        const rim = Array.from({ length: 10 }, (_, n) => {
          const a = (n * Math.PI) / 5 - Math.PI / 2,
            r = n % 2 ? 11 : 28;
          return [r * Math.cos(a), r * Math.sin(a)];
        });
        const facets = ["#ffffed", "#c1deec", "#86baff", "#e4ffff", "#92b3d0"];
        for (let n = 0; n < rim.length; n++)
          shape([[0, 0], rim[n], rim[(n + 1) % 10]], facets[n % 5]);
      }
      if (i === 11) {
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, tau);
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }
    return sheet;
  }
  texture(2, atlas());
  const points = program(
    `precision highp float;
    attribute vec3 pos,tint; attribute vec4 spec; attribute float glyph;
    attribute vec2 numeralTarget;
    attribute vec3 messageTarget,heartTarget;
    uniform float seconds,yaw,distance,horizon,focal,aspect,pixels,violet,mirror,eye,grow;
    uniform float phase,spread,spiral,helix,globe,signature;
    uniform float drift,beat,flower,year,heart,heartReturn,writing,ink;
    uniform float shore,portrait,finale,heartPulse;
    uniform vec3 comet;
    varying vec3 color; varying float alpha, sprite, twist, water;
    ${auroraGeometry}
    vec3 iceRibbon(float angle,float radius,float height,float width,float edge,float frost){
      vec3 radial=vec3(cos(angle),0.,sin(angle));
      float bank=.58*sin(angle*.62+height*.99)+.23;
      vec3 crossSection=vec3(radial.x*cos(bank),sin(bank),radial.z*cos(bank));
      vec3 crossNormal=vec3(-radial.x*sin(bank),cos(bank),-radial.z*sin(bank));
      return radial*radius+vec3(0.,height,0.)+crossSection*edge*width+crossNormal*frost*.075;
    }
    // Preserve the path around the axis while the ribbon winds or separates.
    vec3 windBetween(vec3 from,vec3 to,float progress){
      float first=atan(from.z,from.x);
      float second=atan(to.z,to.x);
      float arc=atan(sin(second-first),cos(second-first));
      float angle=first+arc*progress;
      float radius=mix(length(from.xz),length(to.xz),progress);
      return vec3(radius*cos(angle),mix(from.y,to.y,progress),radius*sin(angle));
    }
    void main(){
      float size=spec.x, group=spec.y, u=spec.z, seed=spec.w;
      vec3 p=pos;float a=1.;float t=seconds;
      float shimmer=.76+.24*sin(seed*211.+drift*(.9+seed*2.6));
      float pulse=pow(.5+.5*cos(6.283*(u-drift*.098)),16.)*smoothstep(8.,10.,t);
      float glint=0.;
      vec3 ribbonTint=tint;
      // Growth follows arc length up a single spiral. Each established turn stays visible.
      if(group<1.5){
        float reveal=1.-smoothstep(grow-.009,grow+.008,u);
        float head=exp(-abs(u-grow)*70.)*(1.-step(.998,grow));
        a=reveal*(.54+head*1.7+pulse*.38)*shimmer;
        // Stray ice grains ease into the climbing strand before settling in place.
        float gather=exp(-max(0.,grow-u)*37.)*(1.-smoothstep(.94,1.,grow));
        p.x+=gather*.095*sin(seed*43.+t*2.);
        p.z+=gather*.095*cos(seed*43.+t*2.);
        p.y+=gather*.080*(seed-.4);
        if(group>.5)a*=smoothstep(3.,8.3,t)*.78;
        size*=1.+head*.75;
      }else if(group<2.5){
        glint=pow(max(0.,cos(yaw*2.3+seed*76.+drift*(.36+seed*.21))),22.);
        a=smoothstep(7.0,9.8,t+(u-.5)*1.5)*shimmer*(.78+.56*glint);
        size*=1.+.14*glint;
      }else if(group<3.5){
        float landing=.3+.7*smoothstep(0.,2.1,t);
        float phase=drift*.045*(.7+u*.4);
        p.xz=mat2(cos(phase),-sin(phase),sin(phase),cos(phase))*p.xz;
        p.xz*=mix(.49,1.,landing);a=(.18+.75*landing)*(.4+.6*shimmer);
      }else if(group<4.5){
        // Wrap snowfall in world space; the camera can pass flakes at different depths.
        p.y=mod(p.y+8.-drift*(.16+.25*seed),8.)-1.;
        p.x+=.23*sin(drift*.32+seed*37.);p.z+=.14*cos(drift*.21+seed*59.);a=(.61+.37*seed)*shimmer;
      }else if(group<7.5){
        float ignition=exp(-pow((t-7.2)*2.1,2.));
        a=smoothstep(6.6,7.6,t)*(.87+.13*shimmer+ignition*.60);
        size*=1.+ignition*.68;
      }else if(group<8.5){
        float burst=smoothstep(0.,1.10,t);
        p.xz*=1.+burst*2.1;p.y+=burst*(u-.47)*.9;
        a=(1.-smoothstep(.35,1.8,t))*shimmer;
      }else if(group<9.5){a=.4+.55*shimmer;
      }else if(group<10.5){
        // A champagne-coloured wake sheds embers behind the white comet.
        float age=grow-u;
        a=step(0.,age)*exp(-age*62.)*(1.-smoothstep(.96,1.,grow))*shimmer;
        p.y-=max(0.,age)*1.4;size*=.8+.6*a;
      }else if(group<11.5){
        p=comet;a=1.-smoothstep(.975,1.,grow);
      }else if(group<12.5){
        // Short sprays from each bough catch a travelling band of light.
        float reveal=1.-smoothstep(grow-.005,grow+.01,u);
        a=reveal*smoothstep(2.5,7.9,t)*(.46+.4*pulse)*shimmer;
      }
      // The same grains open from the tree, wind into two ribbons, then gather into a nebula.
      if(phase>=0. && beat<13. && (group<=2. || group==12.)){
        float wide=smoothstep(.50,1.48,aspect);
        float expansion=spread*mix(.38-.06*portrait,1.,wide);
        p.xz*=1.+expansion*(1.55+.45*sin(u*22.));
        p.y+=expansion*.24*sin(seed*11.+u*11.);

        float strand=step(.5,seed);
        float fibre=fract(seed*23.31);
        float frost=fract(seed*59.19)*2.-1.;
        // Some particles trace the cut edges; the rest fill the face and thickness.
        float edge=mix(fibre*2.-1.,sign(fibre-.5)*(.83+.17*abs(frost)),step(.73,fract(seed*47.77)));
        float coilAngle=u*26.7-phase*.66+.12*sin(u*12.);
        float coilRadius=mix(1.23,.18,pow(u,.89));
        float coilWidth=mix(.255,.096,u)*mix(.87,1.,wide);
        vec3 coil=iceRibbon(coilAngle,coilRadius,.13+u*3.14,coilWidth,edge,frost);
        p=windBetween(p,coil,spiral);

        float braidAngle=u*10.8+strand*3.14159-phase*.66;
        float braidRadius=(.32+.69*sin(3.14159*u))*mix(.84,1.,wide);
        float braidWidth=.088+.142*sin(3.14159*u);
        vec3 braid=iceRibbon(braidAngle,braidRadius,.12+u*3.24,braidWidth,edge,frost);
        p=windBetween(p,braid,helix);

        float ribbonAmount=max(spiral,helix)*(1.-globe);
        float angle=mix(coilAngle,braidAngle,helix)+yaw;
        float face=.5+.5*cos(angle);
        float cutEdge=smoothstep(.69,1.,abs(edge));
        float vein=exp(-abs(edge+.28+.11*sin(u*41.)) * 14.);
        float highlight=pow(.5+.5*cos(u*26.-phase*2.65+strand*1.15),18.);
        vec3 ice=mix(vec3(.32,.63,.92),vec3(.56,.94,1.),face);
        ice=mix(ice,vec3(.55,.57,1.),helix*strand*.29);
        ice=mix(ice,vec3(.91,1.,1.),cutEdge*.69+vein*.15);
        ribbonTint=mix(tint,mix(ice,vec3(1.,.87,.65),highlight*.57),ribbonAmount);
        a*=mix(1.,.48+.38*face+.37*cutEdge+.16*vein+.22*highlight,ribbonAmount);
        size*=mix(1.,1.08+.27*highlight+.13*cutEdge,ribbonAmount);

        // Curving filaments run through the volume at different depths.
        float level=clamp(floor(u*6.),0.,5.);
        float lane=level+step(.5,seed)*.42;
        float thread=fract(seed*53.71);
        float elevation=mix(u,fract(seed*37.93),.46);
        float azimuth=lane*1.0472+elevation*9.2+phase*.33+(thread-.5)*1.12;
        float latitude=asin(clamp(elevation*2.-1.,-.99,.99))+.12*sin(azimuth*2.);
        float shellRadius=mix(1.02,1.26,wide);
        float depthGrain=fract(seed*91.81);
        float volume=mix(.80,1.06,depthGrain)*shellRadius;
        vec3 nebula=vec3(cos(latitude)*cos(azimuth),sin(latitude),cos(latitude)*sin(azimuth))*volume;
        // Fine stardust fills the space between the brighter spiral filaments.
        float core=step(.75,seed);
        float coreAzimuth=thread*6.283+phase*.22;
        float coreY=2.*depthGrain-1.;
        float coreRadius=pow(fract(seed*37.93),.4);
        vec3 dust=vec3(sqrt(1.-coreY*coreY)*cos(coreAzimuth),coreY,
                       sqrt(1.-coreY*coreY)*sin(coreAzimuth))*coreRadius;
        nebula=mix(nebula,dust,core);
        nebula.y=1.76+nebula.y*1.28;
        p=mix(p,nebula,globe);

        // Each lane lifts from the nebula into a petal, with frost inside its bright rim.
        float localBeat=beat-level*.092;
        float close=smoothstep(8.25+thread*.35,11.7,localBeat);
        float bloom=smoothstep(.55,6.65,localBeat)*(1.-close);
        float heading=level*1.04720+.16;
        vec2 spine=vec2(sin(heading),cos(heading));
        vec2 side=vec2(spine.y,-spine.x);
        float phi=atan(pos.z,pos.x)+.55*level+.12*sin(phase*.55);
        float along=(1.+cos(phi))*.5;
        float petalFill=mix(.68,1.,depthGrain);
        float softGrain=(thread-.5)*.075;
        vec2 petal=spine*(.10+1.49*along+softGrain)
                  +side*(.36*sin(phi)+.09*sin(phi*2.))*mix(1.,petalFill,core);
        petal+=.05*vec2(pos.x,pos.y-(level+.51)*.577);
        float widthScale=mix(.73,1.,smoothstep(.48,1.1,aspect))+.13*portrait;
        vec3 blossom=vec3(petal.x,1.78+petal.y,.30*sin(phi)+.12*level-.30);
        // Give the returning grains an arc so opposing petals do not collide at the centre.
        float curl=sin(close*3.14159)*along;
        blossom.xy+=side*curl*.38;
        blossom.z+=curl*sin(heading)*.76;
        blossom.xz*=widthScale;
        p=mix(p,blossom,bloom);
        a*=1.-.17*curl;

        float shape=max(max(spiral,helix),max(globe,bloom));
        a*=mix(1.,mix(1.04,1.28,depthGrain),shape);
        size*=mix(1.,mix(1.,1.33,thread),shape);
        // Let the larger ornaments dissolve into the grains forming each shape.
        if(group==2.) {size*=1.-shape*.48;a*=1.-shape*.33;}
      }
    if(group==7.){
      p.y-=.26*globe*(1.-flower);
      a*=1.-.62*max(globe,flower);
    }
    if(group==3.) a*=(1.-.32*flower)*(1.-.52*ink);
    if(group==4.) a*=1.-.40*max(flower,ink);
      if(mirror>.5){
        if(group==3. || group==4. || group==9.)a=0.;
        p.y=-abs(p.y)-.025;float chop=sin(p.y*56.+seconds*1.6+pos.z*2.8)+.5*sin(p.y*89.-seconds*.8);
        p.x+=chop*(.008+.014*abs(p.y));
        a*=.72*exp(-abs(p.y)*.24);size*=.97;
      }
      float c=cos(yaw),s=sin(yaw);float x=p.x*c-p.z*s;
      float z=p.x*s+p.z*c;
      float depth=distance-z;
      float projection=focal/max(.35,depth);
      vec2 screen=vec2(.5+x*projection/aspect,horizon+(eye-p.y)*projection);
      if(group==9.) { // Far stars on a slowly panning celestial sphere.
        screen=vec2(fract(pos.x-yaw*.10),pos.y*horizon);depth=8.;
      }
      if(group==16.){
        // Dust rises through the same folds as the lit curtains. Each grain fades
        // before wrapping so the layers can drift continuously.
        float back=step(.56,pos.z);
        float life=fract(pos.y+drift*mix(.083,.049,back)*(.65+.55*seed));
        float x=pos.x+.026*sin(drift*.21+pos.x*17.+pos.z*6.)+(life-.5)*.048;
        float skyX=(x-.5)*skySpan(aspect,portrait)+.5+sin(yaw*.23)*.4;
        skyX=1.-abs(mod(skyX,2.)-1.);
        float frontHem=auroraHem(skyX-.12,drift)+.025;
        float rearHem=auroraHem(skyX*.84+.24,-drift*.64)-.09;
        float y=mix(frontHem,rearHem,back)-mix(.16,.115,back)*life;
        float pulse=.68+.32*sin(drift*1.8+seed*68.);
        float folds=.5+.5*sin(36.*skyX+4.1*sin(skyX*12.+drift*.15)+back*2.1);
        a=smoothstep(.0,.19,life)*(1.-smoothstep(.72,1.,life))*pulse*mix(.64,.34,back);
        a*=smoothstep(.023,.10,y)*mix(.34,1.,folds)*mix(.7,1.,smoothstep(.10,.30,abs(x-.5)));
        if(mirror>.5){
          float lake=clamp((horizon-y)/.77,0.,1.);
          y=horizon+(1.-horizon)*lake;
          x+=.008*sin(y*161.+drift*.79+pos.x*5.);
          a*=.20;size*=1.42;
        }
        screen=vec2(x,y);
        depth=8.;
      }
      // Finale destinations belong to the same vertices as the branches and ornaments.
      // The sequence always mixes from the preceding shape, including the return to the tree.
      bool treeGrain=group<=2. || group==7. || group==12.;
      vec3 finaleTint=ribbonTint;
      float finaleSprite=glyph;
      if(treeGrain && finale>0.){
        vec2 centre=vec2(.5,.49);
        vec2 unit=vec2(1./aspect,1.);
        float grain=fract(seed*73.91);
        float angle=6.2831853*fract(seed*131.79+u*.18);
        vec2 axis=vec2(cos(angle),sin(angle));
        float heartWidth=min(.49*aspect,.43);
        float greetingWidth=min(mix(.86,.91,portrait)*aspect,.97);
        vec2 numeral=numeralTarget*min(.78*aspect,.92)+axis*.0035*heartWidth*grain;
        vec3 crystal=heartTarget;
        float turntable=.35*sin(beat*.77)+yaw*.50;
        float viewX=crystal.x*cos(turntable)-crystal.z*sin(turntable);
        float viewZ=crystal.x*sin(turntable)+crystal.z*cos(turntable);
        vec3 p=crystal;
        float f=dot(p.xy,p.xy)+2.25*p.z*p.z-1.;
        float y2=p.y*p.y;
        vec3 normal=normalize(vec3(2.*p.x*(3.*f*f-y2*p.y),
                                   6.*p.y*f*f-3.*y2*(p.x*p.x+.1125*p.z*p.z),
                                   p.z*(13.5*f*f-.225*y2*p.y))+vec3(0.,0.,.0001));
        vec3 viewNormal=vec3(normal.x*cos(turntable)-normal.z*sin(turntable),normal.y,
                             normal.x*sin(turntable)+normal.z*cos(turntable));
        float key=max(0.,dot(viewNormal,vec3(-.48,.55,.68)));
        float front=smoothstep(-.26,.30,viewZ);
        float rim=pow(1.-abs(viewNormal.z),2.);
        vec2 lightSpot=vec2(viewX+.37,crystal.y-.56);
        float gleam=exp(-dot(lightSpot,lightSpot)*5.5)*front;
        float sparkle=pow(max(0.,sin(seed*164.+drift*4.1)),22.)*step(.90,grain);
        float breath=1.+.105*heartPulse;
        vec2 love=vec2(viewX,.12-crystal.y)*heartWidth*.49*breath*(1.+viewZ*.17);
        vec3 rose=mix(vec3(.66,.17,.48),vec3(1.,.44,.65),front*.68+key*.22);
        rose=mix(rose,vec3(1.,.89,.92),min(.93,.21*rim+.31*pow(key,5.)+.66*gleam+.24*sparkle));
        float heartLight=(.16+.16*front+.20*key+.15*rim+.61*gleam+.50*sparkle)*(.92+.27*heartPulse);

        float lift=smoothstep(.05*u,.81+.18*u,year);
        float reshape=smoothstep(grain*.19,.72+grain*.27,heart);
        vec2 sweep=axis*sin(reshape*3.14159)*heartWidth*.26*unit;
        vec2 figures=mix(centre+numeral*unit,centre+love*unit,reshape)+sweep;

        float fold=smoothstep(grain*.14,.76+grain*.24,heartReturn);
        float turn=fold*(1.25+grain*.4);
        vec2 curl=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*love;
        float swirl=angle+fold*.85+writing*1.1;
        vec2 dust=vec2(cos(swirl),sin(swirl))*heartWidth*(.05+.25*sqrt(grain));
        vec2 gathered=centre+(curl*(1.-fold)+dust*fold)*unit;
        figures=mix(figures,gathered,fold);

        bool dedication=messageTarget.z<0.;
        float progress=abs(messageTarget.z);
        float written=dedication
          ? smoothstep(progress*.23,.66+progress*.34,signature)
          : smoothstep(progress*.78,.22+progress*.78,writing);
        float textWidth=dedication ? min(.88*aspect,.99) : greetingWidth;
        float baseline=dedication ? .49+.107*greetingWidth+.019 : .49-.055*greetingWidth;
        vec2 letter=vec2(.5,baseline)+messageTarget.xy*textWidth*unit;
        figures=mix(figures,letter,written);
        figures+=axis*sin(written*3.14159)*heartWidth*.13*unit;

        float travel=lift*finale;
        screen=mix(screen,figures,travel);
        screen+=axis*sin(travel*3.14159)*heartWidth*.12*unit;
        depth=mix(depth,8.,travel);
        float crystalSize=mix(.60,1.32,grain)*(1.+.24*reshape*(1.-fold));
        size=mix(size,crystalSize*mix(1.29,1.08,portrait),travel);
        float brightness=mix(.42,heartLight,reshape);
        brightness=mix(brightness,dedication ? .67 : .60,written);
        brightness*=mix(1.,.18+grain*.22,fold*(1.-written));
        a=mix(a,brightness*shimmer,travel);
        if(mirror>.5){
          float echo=reshape*(1.-fold)*travel;
          vec2 reflected=vec2(figures.x+.008*sin(seconds*2.2+figures.y*91.+seed*5.),
                              shore+.14+(.49-figures.y)*.52);
          screen=mix(screen,reflected,echo);
          a*=1.-travel+.24*echo;
        }
        finaleTint=mix(tint,mix(vec3(1.,.81,.49),rose,reshape*(1.-fold)),
                       travel);
        finaleSprite=mix(glyph,0.,step(.24,travel));
      }
      float diameter=size*pixels*clamp(8./max(depth,.1),.5,2.8);
      gl_Position=vec4(screen.x*2.-1.,1.-screen.y*2.,0.,1.);
      if(group==3. || group==4.) a*=1.-.80*finale;
      if(depth<.55||a<.006)gl_Position=vec4(4.,4.,0.,1.);
      gl_PointSize=clamp(diameter,1.,180.);
      alpha=a*min(1.,diameter*diameter);
      color=mix(finaleTint,vec3(finaleTint.b*.98,finaleTint.r*.70+finaleTint.g*.15,finaleTint.b),violet*.73);
      if(group==10. || group==11.)color=tint;
      if(group==16.)color=mix(tint,vec3(.75,.52,1.),violet);
      color=mix(color,vec3(1.,.94,.83),.37*glint);
      sprite=finaleSprite;twist=(seed*6.28+drift*(.08+.18*seed))*step(2.5,finaleSprite);
      if(glyph==12.)twist=.065*sin(drift*.47);
      water=mirror;
    }`,
    `precision mediump float;
    uniform sampler2D symbols; varying vec3 color;varying float alpha,sprite,twist,water;
    void main(){
      vec2 p=gl_PointCoord-.5;float s=sin(twist),c=cos(twist);
      p=mat2(c,-s,s,c)*p+.5;
      if(min(p.x,p.y)<0. || max(p.x,p.y)>1.) discard;
      vec2 cell=vec2(mod(sprite,4.),floor(sprite/4.));
      vec4 ink=texture2D(symbols,(cell+clamp(p,.007,.993))*.25);
      float a=alpha*ink.a;
      if(water>.5)a*=.66+.34*sin(gl_FragCoord.y*.82);
      gl_FragColor=vec4(color*ink.rgb,a);
    }`
  );

  const data = [];
  const add = (x, y, z, col, size, group, u, sprite) =>
    data.push(x, y, z, ...col, size, group, u, random(), sprite);
  const ice = [
    [0.74, 0.93, 1],
    [0.36, 0.82, 1],
    [0.96, 0.98, 1],
    [0.54, 0.78, 1],
    [0.9, 0.89, 1],
    [0.84, 1, 1],
  ];
  const pick = (arr) => arr[Math.floor(random() * arr.length)];
  const H = 3.46;
  function ribbon(u) {
    const angle = u * tau * 8.15 + 0.6 * Math.sin(u * 15.4) + 0.21 * Math.sin(u * 38);
    const r = 1.2 * Math.pow(1 - u, 0.84) * (0.97 + 0.056 * Math.sin(u * 31));
    return [angle, r];
  }
  // The main strand has a dense bright spine, diffuse grains and occasional pin-sharp glints.
  for (let i = 0; i < 15200; i++) {
    const u = 1 - Math.sqrt(random());
    const [angle, r] = ribbon(u);
    const haze = random() < 0.31;
    const width = haze ? 0.079 : 0.017 + random() * 0.012;
    const radius = r + normal() * width * (1 - 0.56 * u);
    const a = angle + normal() * width;
    const y = 0.02 + u * H + normal() * width * (1 - 0.5 * u);
    add(
      radius * Math.cos(a),
      y,
      radius * Math.sin(a),
      pick(ice),
      0.35 + random() * (haze ? 1.18 : 1.72),
      0,
      u,
      0
    );
  }
  for (let i = 0; i < 3800; i++) {
    const u = 1 - Math.sqrt(random());
    const a = random() * tau;
    const radius = 1.2 * (1 - u) * Math.sqrt(random());
    add(
      Math.cos(a) * radius,
      u * H,
      Math.sin(a) * radius,
      pick(ice),
      0.34 + random() * 1.5,
      1,
      u,
      0
    );
  }
  for (let i = 0; i < 245; i++) {
    const u = 1 - Math.sqrt(random());
    const a = random() * tau;
    const r = 1.18 * Math.pow(1 - u, 0.85) * (0.66 + 0.39 * random());
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      y = u * H + 0.03;
    const type = pick([2, 3, 3, 3, 4, 4, 5, 5, 6, 7, 8]);
    const col = pick(ice);
    const size = (9 + random() * 13.2) * (0.79 + 0.21 * (1 - u));
    add(x, y, z, col, size, 2, u, type);
    if (i % 4 === 0)
      add(x, y, z, [col[0] * 0.29, col[1] * 0.5, col[2] * 0.65], size * 1.95, 2, u, 9);
  }
  for (let i = 0; i < 8900; i++) {
    const a = random() * tau;
    const ring = random();
    const r =
      ring < 0.18
        ? 1.17 + normal() * 0.035
        : ring < 0.27
          ? 1.54 + normal() * 0.023
          : 0.13 + Math.pow(random(), 1.28) * 5.15;
    add(
      Math.cos(a) * r,
      normal() * 0.019,
      Math.sin(a) * r,
      pick(ice),
      0.32 + random() * 1.13,
      3,
      r / 5,
      0
    );
  }
  // A shallow pool of blue glints anchors the reflected trunk at the waterline.
  for (let i = 0; i < 2400; i++) {
    const a = random() * tau,
      r = 0.96 * Math.sqrt(random());
    add(
      Math.cos(a) * r,
      normal() * 0.015,
      Math.sin(a) * r,
      [0.32, 0.8, 1],
      0.55 + random() * 1.5,
      3,
      0,
      0
    );
  }
  for (let i = 0; i < 1020; i++) {
    const k = random();
    add(
      (random() - 0.5) * 16,
      random() * 8,
      (random() - 0.5) * 13,
      pick(ice),
      k < 0.86 ? 0.95 + random() * 2.7 : 4.2 + random() * 6.6,
      4,
      0,
      k < 0.85 ? 0 : pick([2, 3, 3, 4, 7, 11])
    );
  }
  for (let i = 0; i < 370; i++)
    add(random(), random(), 0, pick(ice), 0.4 + random() * 1.55, 9, 0, 0);
  for (let i = 0; i < 500; i++) {
    const u = random(),
      a = random() * tau;
    const r = (0.035 + 0.28 * Math.sin(u * Math.PI)) * Math.sqrt(random());
    add(
      r * Math.cos(a),
      1.53 + (u - 0.5) * 1.14,
      r * Math.sin(a),
      pick(ice),
      0.51 + random() * 1.1,
      8,
      u,
      0
    );
  }
  for (const [size, glyph] of [
    [47, 9],
    [24, 2],
    [18, 8],
  ])
    add(0, 1.59, 0, [0.8, 0.98, 1], size, 8, 0.5, glyph);
  for (const [size, glyph] of [
    [57, 9],
    [28, 2],
    [34, 12],
    [5, 0],
  ])
    add(0, H + 0.045, 0, [0.78, 0.94, 1], size, 7, 1, glyph);
  // Each spray is a curved bough of tiny ice needles. Their fixed seeds keep the
  // branches coherent as the camera moves and the light passes over them.
  for (let branch = 0; branch < 165; branch++) {
    const u = 0.035 + random() * 0.89;
    const angle = tau * random();
    const radius = 1.16 * Math.pow(1 - u, 0.85);
    const length = 0.17 + random() * 0.16;
    for (let j = 0; j < 23; j++) {
      const along = j / 22;
      const r = radius * (1 - length + length * along);
      const fan = 0.045 * Math.sin(Math.PI * along) * (j % 2 ? 1 : -1);
      add(
        r * Math.cos(angle) - fan * Math.sin(angle),
        H * u - 0.09 * Math.sin(along * Math.PI) + along * 0.025 + normal() * 0.006,
        r * Math.sin(angle) + fan * Math.cos(angle),
        pick(ice),
        0.6 + random() * 1.7,
        12,
        u,
        0
      );
    }
  }
  for (let i = 0; i < 2600; i++) {
    const u = random();
    const [angle, r] = ribbon(u);
    add(
      r * Math.cos(angle) + normal() * 0.024,
      H * u + normal() * 0.026,
      r * Math.sin(angle) + normal() * 0.024,
      [1, 0.82 + random() * 0.14, 0.69 + random() * 0.23],
      0.75 + random() * 2.25,
      10,
      u,
      0
    );
  }
  for (const [size, sprite, color] of [
    [49, 9, [0.67, 0.69, 0.46]],
    [23, 2, [1, 0.96, 0.82]],
    [6, 0, [1, 1, 1]],
  ])
    add(0, 0, 0, color, size, 11, 0, sprite);
  // Keep the existing particle seeds for the lettering when the sky layer changes.
  const letteringSeed = state;
  for (let i = 0; i < 1350; i++) {
    const x = random(),
      age = random(),
      layer = random();
    const bright = random() > 0.94;
    add(
      x,
      age,
      layer,
      layer > 0.56 ? [0.61, 0.63, 1] : [0.45, 1, 0.87],
      bright ? 3.4 + random() * 1.5 : 0.88 + random() * 1.75,
      16,
      0,
      0
    );
  }
  state = letteringSeed;
  // Masks and pen strokes supply destinations only. They do not create visible particles.
  const letters = document.createElement("canvas");
  letters.width = 320;
  letters.height = 110;
  const ctx = letters.getContext("2d");
  ctx.font = "italic 91px Georgia,serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("2026", 160, 58);
  const mask = ctx.getImageData(0, 0, 320, 110).data;
  const numerals = [];
  for (let y = 0; y < 110; y++) {
    for (let x = 0; x < 320; x++) {
      if (mask[(y * 320 + x) * 4 + 3] < 96) continue;
      numerals.push([(x - 160) * 0.0035, (y - 56) * 0.0035 + 0.016]);
    }
  }
  const lettering = sampleGreeting();
  const strokes = lettering.samples.flatMap((point) => {
    const pressure = 0.22 + 0.66 * Math.max(0, -point.nx);
    return [-pressure, 0, pressure].map((offset) => [
      (point.x + point.nx * offset + 5) / lettering.width - 0.5,
      (point.y + point.ny * offset - 30) / lettering.width,
      point.length / lettering.length,
    ]);
  });
  const dedication = document.querySelector("#greeting p").textContent.trim();
  const stamp = document.createElement("canvas");
  const brush = stamp.getContext("2d");
  const font = '400 40px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
  brush.font = font;
  stamp.width = Math.ceil(brush.measureText(dedication).width) + 8;
  stamp.height = 58;
  brush.font = font;
  brush.textBaseline = "middle";
  brush.fillText(dedication, 4, 29, stamp.width - 8);
  const imprint = brush.getImageData(0, 0, stamp.width, stamp.height).data;
  const dedicationTargets = [];
  for (let y = 1; y < stamp.height; y++) {
    for (let x = 1; x < stamp.width; x++) {
      if (imprint[(y * stamp.width + x) * 4 + 3] < 64) continue;
      dedicationTargets.push([x / stamp.width - 0.5, (y - 29) / stamp.width, -x / stamp.width]);
    }
  }
  function inHeart(x, y, z) {
    const yCubed = y * y * y;
    const radius = x * x + y * y + 2.25 * z * z - 1;
    return radius ** 3 < (x * x + 0.1125 * z * z) * yCubed;
  }

  // Uniform samples cover the face without concentrating grains along the centre seam.
  // A mix of front, back and interior points gives the crystal its thickness.
  function sampleHeart() {
    let x, y;
    do {
      x = (random() - 0.5) * 2.42;
      y = random() * 2.35 - 1.04;
    } while (!inHeart(x, y, 0));
    let inside = 0;
    let outside = 0.92;
    for (let step = 0; step < 6; step++) {
      const middle = (inside + outside) / 2;
      if (inHeart(x, y, middle)) inside = middle;
      else outside = middle;
    }
    const layer = random();
    const z = inside * (layer < 0.53 ? 0.78 + layer * 0.4 : 1 - (layer - 0.53) * 4.25);
    return [x, y, z];
  }

  const sceneCount = data.length / 11;
  const destinations = new Float32Array(sceneCount * 8);
  for (let index = 0; index < sceneCount; index++) {
    const offset = index * 11;
    const group = data[offset + 7];
    if (group > 2 && group !== 7 && group !== 12) continue;
    const seed = data[offset + 9];
    const number = numerals[Math.floor(seed * numerals.length)];
    const writtenTargets =
      index % 10 >= 3 || !dedicationTargets.length ? strokes : dedicationTargets;
    const sample = (seed * 71.93) % 1;
    const message = writtenTargets[Math.floor(sample * writtenTargets.length)];
    destinations.set([...number, ...message, ...sampleHeart()], index * 8);
  }
  const cloud = buffer(data);
  const destinationBuffer = buffer(destinations);
  const location = (prog, names) =>
    Object.fromEntries(names.split(" ").map((n) => [n, gl.getUniformLocation(prog, n)]));
  const bg = location(
    sky,
    "startPlate fullPlate seconds lit angle violet horizon aspect quiet drift shore portrait sinceImpact yearWaterline finale heartPresence heartPulse"
  );
  const pu = location(
    points,
    "seconds yaw distance horizon focal aspect pixels violet mirror eye grow comet symbols beat flower year heart heartReturn writing ink drift signature spread spiral helix globe phase shore portrait finale heartPulse"
  );
  const corner = gl.getAttribLocation(sky, "corner");
  const attrs = [
    ["pos", 3, 0],
    ["tint", 3, 3],
    ["spec", 4, 6],
    ["glyph", 1, 10],
  ].map(([name, n, off]) => [gl.getAttribLocation(points, name), n, off]);
  const targets = [
    [gl.getAttribLocation(points, "numeralTarget"), 2, 0],
    [gl.getAttribLocation(points, "messageTarget"), 3, 2],
    [gl.getAttribLocation(points, "heartTarget"), 3, 5],
  ];
  gl.useProgram(sky);
  gl.uniform1i(bg.startPlate, 0);
  gl.uniform1i(bg.fullPlate, 1);
  gl.useProgram(points);
  gl.uniform1i(pu.symbols, 2);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    onFailure();
  });
  function draw(time, still, orbit = 0) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2, 2300 / Math.max(w, h));
    const pw = Math.round(w * dpr),
      ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
      gl.viewport(0, 0, pw, ph);
    }
    const aspect = w / h;
    const lit = smooth(0.45, 9.8, time);
    const grow = clamp(0.018 + time / 7.2);
    const [cometAngle, cometRadius] = ribbon(grow);
    const {
      beat,
      flower,
      spread,
      spiral,
      helix,
      globe,
      phase,
      year,
      sinceImpact,
      heart,
      heartPulse,
      heartPresence,
      finale,
      heartReturn,
      writing,
      ink,
      signature,
      yaw: scriptedYaw,
      drift,
    } = performanceAt(time, still);
    const yaw = scriptedYaw + orbit;
    const violet = Math.max(0.72 * flower, 0.55 * globe, 0.16 * helix);
    // Give portrait screens a wider camera view and more lake below the tree for the finale.
    const portrait = 1 - smooth(0.5, 1.05, aspect);
    const shore = 0.752 - 0.064 * portrait;
    const horizon = 0.522 + 0.035 * lit + 0.009 * Math.sin(yaw) - 0.037 * portrait;
    const focal = Math.min(1.54, aspect * (2.91 - 0.39 * portrait));
    const distance = 7.95 + 1.68 * spread * (1 - smooth(0.52, 1.05, aspect));
    const eye = ((shore - horizon) * distance) / focal;
    const yearWaterline = horizon + ((eye - 0.017) * focal) / (distance - 3.36);
    gl.disable(gl.BLEND);
    gl.useProgram(sky);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    for (const [k, v] of Object.entries({
      seconds: time,
      quiet: Math.max(flower * 0.8, globe * 0.34, ink),
      drift,
      lit,
      angle: yaw,
      violet,
      horizon,
      aspect,
      shore,
      portrait,
      sinceImpact,
      yearWaterline,
      heartPresence,
      heartPulse,
      finale,
    }))
      gl.uniform1f(bg[k], v);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(corner);
    gl.useProgram(points);
    gl.bindBuffer(gl.ARRAY_BUFFER, cloud);
    for (const [attr, n, off] of attrs) {
      gl.enableVertexAttribArray(attr);
      gl.vertexAttribPointer(attr, n, gl.FLOAT, false, 44, off * 4);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, destinationBuffer);
    for (const [attr, n, off] of targets) {
      gl.enableVertexAttribArray(attr);
      gl.vertexAttribPointer(attr, n, gl.FLOAT, false, 32, off * 4);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    const values = {
      seconds: time,
      grow,
      yaw,
      distance,
      horizon,
      focal,
      aspect,
      shore,
      portrait,
      pixels: (ph / 506) * (focal / 1.54),
      violet,
      beat,
      flower,
      spread,
      spiral,
      helix,
      globe,
      phase,
      year,
      heart,
      heartPulse,
      finale,
      heartReturn,
      writing,
      ink,
      drift,
      eye,
      signature,
    };
    for (const [k, v] of Object.entries(values)) gl.uniform1f(pu[k], v);
    gl.uniform3f(
      pu.comet,
      cometRadius * Math.cos(cometAngle),
      0.02 + H * grow,
      cometRadius * Math.sin(cometAngle)
    );
    gl.uniform1f(pu.mirror, 1);
    gl.drawArrays(gl.POINTS, 0, sceneCount);
    gl.uniform1f(pu.mirror, 0);
    gl.drawArrays(gl.POINTS, 0, sceneCount);
    for (const [attr] of targets) gl.disableVertexAttribArray(attr);
    for (const [attr] of attrs) gl.disableVertexAttribArray(attr);
    return signature * ink;
  }
  return { draw };
}
