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
  const sky = program(
    "attribute vec2 corner; varying vec2 uv; void main(){uv=corner*vec2(.5,-.5)+.5;gl_Position=vec4(corner,0,1);}",
    `precision highp float;
    varying vec2 uv; uniform sampler2D startPlate,fullPlate;
    uniform float seconds,lit,angle,violet,horizon,spread,aspect;
    void main(){
      vec2 p=uv;
      float skySide=1.-smoothstep(horizon-.012,horizon+.012,p.y);
      float altitude=clamp(1.-p.y/horizon,0.,1.);
      float shift=angle*.23;
      float pan=sin(shift)*.4;
      // Mirror the skyline at its edges so the landscape stays continuous during an orbit.
      float x=(p.x-.5)*min(1.,mix(.70,1.,smoothstep(.45,1.78,aspect)))+.5+pan;
      x+=skySide*altitude*.025*(sin(seconds*.15+p.y*6.)-sin(p.y*6.));
      x=1.-abs(mod(x,2.)-1.);
      float skyY=p.y/horizon;
      float waterY=(p.y-horizon)/(1.-horizon);
      float sway=sin(x*8.+seconds*.19)*.011*altitude;
      float ripple=sin(p.y*233.+seconds*.7+x*4.)*.0018*max(waterY,0.);
      vec2 first=vec2(x+ripple,p.y<horizon ? skyY*.512+sway : .512+waterY*.488);
      vec2 last=vec2(x+ripple,p.y<horizon ? skyY*.551+sway : .551+waterY*.449);
      vec3 c=mix(texture2D(startPlate,first).rgb,texture2D(fullPlate,last).rgb,lit);
      // Preserve the dark water between the reflected curtains.
      float night=smoothstep(.35,.98,abs(sin(angle*.48)));
      c*=1.-.63*night;
      float cyan=max(0.,c.g-c.r*.85);
      c=mix(c,vec3(c.r+cyan*.98,c.g*.36,c.b*.78+cyan*.23),violet);
      float curtain=pow(max(0.,sin(x*71.+sin(x*19.+seconds*.11)*2.)),4.);
      c+=vec3(.018,.052,.08)*curtain*cyan*skySide*altitude;
      vec2 d=(uv-vec2(.5,.752))*vec2(aspect,1.);
      float caustic=exp(-d.x*d.x*71.-d.y*d.y*1700.);
      float gleam=.91+.09*cos(d.y*777.+sin(d.x*31.+seconds*.43));
      c+=mix(vec3(.025,.25,.35),vec3(.27,.10,.25),violet)*caustic*gleam*(.25+lit*.75);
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
    for (let i = 0; i < 12; i++) {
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
    uniform float seconds,showTime,started,yaw,distance,horizon,focal,aspect,pixels,violet,spread,mirror,eye,heartSide;
    varying vec3 color; varying float alpha, sprite, twist, water;
    void main(){
      float size=spec.x, group=spec.y, u=spec.z, seed=spec.w;
      vec3 p=pos;float a=1.;float t=showTime;
      float shimmer=.76+.24*sin(seed*211.+seconds*(.9+seed*2.6));
      float grow=clamp((t-1.50)/6.05,0.,1.);
      // Growth follows arc length up a single spiral. Each established turn stays visible.
      if(group<1.5){
        float reveal=1.-smoothstep(grow-.009,grow+.008,u);
        float head=exp(-abs(u-grow)*70.)*(1.-step(.998,grow));
        a=started*reveal*(.62+head*1.7)*shimmer;
        if(group>.5)a*=smoothstep(3.,8.3,t)*.78;
        p.xz*=1.+spread*(1.55+.45*sin(u*22.));
        p.y+=spread*.24*sin(seed*11.+u*11.);
        size*=1.+head*.75;
      }else if(group<2.5){
        a=smoothstep(8.0,10.7,t+(u-.5)*1.5)*shimmer*started;
        p.xz*=1.+spread*(1.55+.45*sin(u*22.));p.y+=spread*.43*sin(seed*54.);
      }else if(group<3.5){
        float landing=smoothstep(.3,2.5,t)*started;
        float phase=seconds*.045*(.7+u*.4);
        p.xz=mat2(cos(phase),-sin(phase),sin(phase),cos(phase))*p.xz;
        p.xz*=mix(.49,1.,landing);a=(.18+.75*landing)*(.4+.6*shimmer);
      }else if(group<4.5){
        // Wrap snowfall in world space; the camera can pass flakes at different depths.
        p.y=mod(p.y+8.-seconds*(.16+.25*seed),8.)-1.;
        p.x+=.23*sin(seconds*.32+seed*37.);a=(.61+.37*seed)*shimmer;
      }else if(group<6.5){
        a=smoothstep(13.7,15.9,t)*started*shimmer;
        float side=group<5.5?-1.:1.;
        p*=mix(.49,1.,smoothstep(.45,1.45,aspect));
        p.x+=side*heartSide;p.y+=2.30+.085*sin(seconds*.47+side);p.z+=side*.48;
        if(group>5.5)p.y+=.29;
      }else if(group<7.5){
        a=(.14*(1.-started)+smoothstep(7.0,8.4,t)*started)*(.92+.08*shimmer);
      }else if(group<8.5){
        float burst=smoothstep(0.,1.10,t)*started;
        p.xz*=1.+burst*2.1;p.y+=burst*(u-.47)*.9;
        a=(1.-smoothstep(.35,1.8,t)*started)*shimmer;
      }else{a=.4+.55*shimmer;}
      if(mirror>.5){
        if(group==3. || group==4. || group==9.)a=0.;
        p.y=-abs(p.y)-.025;p.x+=.013*sin(p.y*62.+seconds*1.75+pos.z*3.);
        a*=.72*exp(-abs(p.y)*.24);size*=.97;
      }
      float c=cos(yaw),s=sin(yaw);float x=p.x*c-p.z*s;
      float z=p.x*s+p.z*c;float depth=distance-z;
      float projection=focal/max(.35,depth);
      vec2 screen=vec2(.5+x*projection/aspect,horizon+(eye-p.y)*projection);
      if(group==9.) { // Far stars on a slowly panning celestial sphere.
        screen=vec2(fract(pos.x-yaw*.10),pos.y*horizon);depth=8.;
      }
      float diameter=size*pixels*clamp(8./max(depth,.1),.5,2.8);
      gl_Position=vec4(screen.x*2.-1.,1.-screen.y*2.,0.,1.);
      if(depth<.55||a<.006)gl_Position=vec4(4.,4.,0.,1.);
      gl_PointSize=clamp(diameter,1.,180.);
      alpha=a*min(1.,diameter*diameter);
      color=mix(tint,vec3(tint.b*.98,tint.r*.70+tint.g*.15,tint.b),violet*.73);
      if(group==6.)color=tint;
      sprite=glyph;twist=(seed*6.28+seconds*(.08+.18*seed))*step(2.5,glyph);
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
    [59, 9],
    [37, 2],
    [21, 7],
    [8, 0],
  ])
    add(0, H + 0.045, 0, [0.78, 0.94, 1], size, 7, 1, glyph);
  // Sample the contours of the numerals into real points, so their reverse is visible on orbit.
  const letters = document.createElement("canvas");
  letters.width = 360;
  letters.height = 130;
  const ctx = letters.getContext("2d");
  ctx.font = "bold 116px Georgia,serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("2026", 180, 68);
  const mask = ctx.getImageData(0, 0, 360, 130).data;
  for (let i = 0; i < 18500; i++) {
    const x = random() * 360,
      y = random() * 130;
    if (mask[(Math.floor(y) * 360 + Math.floor(x)) * 4 + 3] < 80) continue;
    add(
      (x - 180) * 0.0055,
      (65 - y) * 0.0055,
      normal() * 0.016,
      [0.7 + random() * 0.3, 0.88, 1],
      0.5 + random() * 0.85,
      5,
      0,
      0
    );
  }
  for (let i = 0; i < 2950; i++) {
    const t = random() * tau;
    const band = pick([0.78, 0.92, 1, 1]);
    const r = band * (1 + normal() * 0.015);
    const x = 16 * Math.sin(t) ** 3,
      y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    add(
      x * 0.032 * r + normal() * 0.009,
      y * 0.033 * r + normal() * 0.009,
      0.13 * Math.sin(2 * t) + normal() * 0.036,
      [1, 0.48 + random() * 0.31, 0.87],
      0.38 + random() * 1.14,
      6,
      0,
      0
    );
  }
  const cloud = buffer(data);
  const count = data.length / 11;
  const location = (prog, names) =>
    Object.fromEntries(names.split(" ").map((n) => [n, gl.getUniformLocation(prog, n)]));
  const bg = location(sky, "startPlate fullPlate seconds lit angle violet horizon spread aspect");
  const pu = location(
    points,
    "seconds showTime started yaw distance horizon focal aspect pixels violet spread mirror eye heartSide symbols"
  );
  const corner = gl.getAttribLocation(sky, "corner");
  const attrs = [
    ["pos", 3, 0],
    ["tint", 3, 3],
    ["spec", 4, 6],
    ["glyph", 1, 10],
  ].map(([name, n, off]) => [gl.getAttribLocation(points, name), n, off]);
  gl.useProgram(sky);
  gl.uniform1i(bg.startPlate, 0);
  gl.uniform1i(bg.fullPlate, 1);
  gl.useProgram(points);
  gl.uniform1i(pu.symbols, 2);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    onFailure();
  });
  function draw(time, elapsed, started, orbit, zoom, tilt, still) {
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
    const lit = started ? smooth(1, 10.7, elapsed) : 0;
    const tour = started && !still ? Math.max(0, elapsed - 14.9) : 0;
    const yaw =
      orbit +
      0.04 * Math.sin(time * 0.2) +
      smooth(0, 2.4, tour) * 1.3 +
      tour * 0.31 +
      smooth(1.4, 3.1, tour) * 1.7;
    const expand = smooth(3.5, 5.9, tour) * (1 - smooth(11.8, 13.9, tour));
    const violet =
      smooth(9.3, 12.0, tour) * (1 - smooth(17.6, 20.5, tour)) +
      0.72 * smooth(25, 29, tour) * (0.5 + 0.5 * Math.sin(tour * 0.23));
    const horizon = 0.522 + 0.035 * lit + 0.061 * smooth(0, 3, tour) + tilt;
    const focal = Math.min(1.54, aspect * 2.91);
    const distance = (7.95 - expand * 0.74) / zoom;
    const eye = ((0.752 - horizon) * distance) / focal;
    gl.disable(gl.BLEND);
    gl.useProgram(sky);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    for (const [k, v] of Object.entries({
      seconds: time,
      lit,
      angle: yaw,
      violet,
      horizon,
      spread: expand,
      aspect,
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
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    const values = {
      seconds: time,
      showTime: elapsed,
      started: started ? 1 : 0,
      yaw,
      distance,
      horizon,
      focal,
      aspect,
      pixels: (ph / 506) * (focal / 1.54),
      violet,
      spread: expand,
      eye,
      heartSide: Math.min(2.18, aspect * 2.0),
    };
    for (const [k, v] of Object.entries(values)) gl.uniform1f(pu[k], v);
    gl.uniform1f(pu.mirror, 1);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.uniform1f(pu.mirror, 0);
    gl.drawArrays(gl.POINTS, 0, count);
    for (const [attr] of attrs) gl.disableVertexAttribArray(attr);
  }
  return { draw };
}
