import { $, saveData } from "./dom";

// Each latitude ring has its own number of photos so the frames stay similar in size.
const rows = [
  [36, 37],
  [14, 20, 32, "x31"],
  ["x65", 1, 12, 7, 31, 11, "x70"],
  ["x11", 30, 22, "x101", 13, "x8", 16],
  [17, 34, 21, 33],
  [18, 19],
];
const bands = rows.map((row) => row.length);
const TAU = Math.PI * 2,
  tilt = -0.205,
  tw = 2048,
  th = 1152;
let mapPromise, standardMap, hdPromise;
async function makeMap(src = "/landing/pics/satlas.webp") {
  const img = new Image();
  img.decoding = "async";
  img.fetchPriority = "low";
  img.src = src;
  await img.decode();
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(img, { premultiplyAlpha: "premultiply" });
    } catch {}
  }
  return img;
}
// Orthographic projection from the visible hemisphere onto the photo map.
function shader(el, map) {
  const gl = el.getContext("webgl", {
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  const program = gl.createProgram();
  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program, sh);
    gl.deleteShader(sh);
  }
  compile(
    gl.VERTEX_SHADER,
    "attribute vec2 pos;varying vec2 pt;void main(){gl_Position=vec4(pos,0.,1.);pt=pos*vec2(1.,-1.);}",
  );
  compile(
    gl.FRAGMENT_SHADER,
    `precision highp float;
varying vec2 pt;
uniform sampler2D tex;
uniform vec3 axis;
void main(){
 float r=dot(pt,pt);
 if(r>1.){gl_FragColor=vec4(0.);return;}
 vec2 q=mat2(.979061,.203567,-.203567,.979061)*pt;
 float z=sqrt(max(0.,1.-r));
 float h=q.y*axis.y+z*axis.z;
 float d=z*axis.y-q.y*axis.z;
 vec2 uv=vec2(fract(atan(q.x,d)/6.28318531+axis.x),.5+asin(clamp(h,-1.,1.))/3.14159265);
 vec4 col=texture2D(tex,uv);
 float rim=pow(1.-z,2.);
 col.rgb=col.rgb*(1.-.2*rim-.05*pt.y)+vec3(.78,.84,1.)*col.a*rim*.21;
 gl_FragColor=col;
}`,
  );
  gl.linkProgram(program);
  // biome-ignore lint/correctness/useHookAtTopLevel: WebGL program binding.
  gl.useProgram(program);
  const vertex = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertex);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const loc = gl.getAttribLocation(program, "pos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, map);
  const axis = gl.getUniformLocation(program, "axis");
  return {
    supportsHD: gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096,
    upgrade(image) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        image,
      );
    },
    draw: (turn, pitch) => {
      gl.viewport(0, 0, el.width, el.height);
      gl.uniform3f(axis, turn, Math.cos(pitch), Math.sin(pitch));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    free() {
      gl.deleteProgram(program);
      gl.deleteBuffer(vertex);
      gl.deleteTexture(tex);
    },
  };
}
function uv(x, y, pitch) {
  const dx = x * Math.cos(tilt) + y * Math.sin(tilt),
    dy = -x * Math.sin(tilt) + y * Math.cos(tilt),
    z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
  return [
    Math.atan2(dx, z * Math.cos(pitch) - dy * Math.sin(pitch)) / TAU,
    0.5 +
      Math.asin(
        Math.min(1, Math.max(-1, dy * Math.cos(pitch) + z * Math.sin(pitch))),
      ) /
        Math.PI,
  ];
}
// Software path precomputes the projection and copies one texture sample per pixel.
function raster(el, map) {
  const tile = document.createElement("canvas");
  tile.width = tw;
  tile.height = th;
  const read = tile.getContext("2d", { willReadFrequently: true });
  read.drawImage(map, 0, 0, tw, th);
  let ctx = el.getContext("2d"),
    src = new Uint32Array(read.getImageData(0, 0, tw, th).data.buffer),
    n,
    buffer,
    buf,
    index,
    p0;
  return {
    soft: true,
    upgrade(image) {
      read.clearRect(0, 0, tw, th);
      read.drawImage(image, 0, 0, tw, th);
      src = new Uint32Array(read.getImageData(0, 0, tw, th).data.buffer);
    },
    free() {},
    draw(turn, pitch) {
      if (n !== el.width || pitch !== p0) {
        n = el.width;
        p0 = pitch;
        buffer = ctx.createImageData(n, n);
        buf = new Uint32Array(buffer.data.buffer);
        index = new Int32Array(n * n);
        for (let y = 0, i = 0; y < n; y++)
          for (let x = 0; x < n; x++, i++) {
            const a = (2 * x + 1) / n - 1,
              b = (2 * y + 1) / n - 1;
            if (a * a + b * b > 1) {
              index[i] = -1;
              continue;
            }
            const [u, v] = uv(a, b, pitch);
            index[i] =
              Math.min(th - 1, Math.trunc(v * th)) * tw +
              (Math.trunc((1 + u) * tw) & (tw - 1));
          }
      }
      const dx = Math.floor(turn * tw);
      for (let i = 0; i < index.length; i++) {
        const j = index[i];
        if (j >= 0) buf[i] = src[(j & ~(tw - 1)) + ((j + dx) & (tw - 1))];
      }
      ctx.putImageData(buffer, 0, 0);
    },
  };
}
export async function mountPlanet(el, pickRoom, signal) {
  const viewer = $("#viewer"),
    sheet = $("#sheet");
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  let still = preference.matches;

  if (!el) return;
  let map;
  // Render a small built-in texture immediately, including on a cold deep link.
  try {
    mapPromise ??= makeMap("/landing/pics/globe.webp").catch(() => makeMap());
    map = await mapPromise;
  } catch (error) {
    mapPromise = null;
    throw error;
  }
  if (signal.aborted || !el.isConnected) return;
  let renderer;
  try {
    renderer = shader(el, map);
  } catch {}
  if (!renderer) {
    const next = el.cloneNode();
    el.replaceWith(next);
    el = next;
    renderer = raster(el, map);
  }
  const parent = el.parentElement;
  let turn = 0.497,
    pitch = 0.115,
    speed = 0,
    frame = 0,
    prev = 0,
    tracking = null,
    visible = false,
    inside = false,
    dirty = true,
    coast = 0;
  function draw() {
    renderer.draw(turn, pitch);
    dirty = false;
  }
  // Match the display's physical pixels. Keep the smaller texture on
  // low-density displays and in the CPU-only renderer.
  const resolution = () =>
    Math.round(
      Math.min(
        renderer.soft ? 800 : 1320,
        el.clientWidth * Math.min(3, Math.max(1.25, devicePixelRatio)),
      ),
    );
  let disposed = false,
    requestedHD = false,
    usingHD = false;
  standardMap ??= makeMap().catch(() => {
    standardMap = null;
    return null;
  });
  standardMap.then((image) => {
    if (!image || disposed || usingHD || !el.isConnected) return;
    renderer.upgrade(image);
    dirty = true;
    wake();
  });
  function sharpen() {
    if (requestedHD || !renderer.supportsHD || el.width <= 600 || saveData())
      return;
    requestedHD = true;
    hdPromise ??= makeMap("/landing/pics/satlasHD.webp").catch(() => {
      hdPromise = null;
      return null;
    });
    hdPromise.then((image) => {
      if (!image || disposed || !el.isConnected) return;
      usingHD = true;
      renderer.upgrade(image);
      dirty = true;
      wake();
    });
  }
  const sizing = new ResizeObserver(() => {
    const width = resolution();
    if (width > 0 && width !== el.width) {
      el.width = el.height = width;
      draw();
      sharpen();
    }
  });
  sizing.observe(el);
  preference.addEventListener(
    "change",
    () => {
      still = preference.matches;
      wake();
    },
    { signal },
  );
  function tick(ts) {
    frame = 0;
    if (
      !visible ||
      !el.isConnected ||
      document.hidden ||
      sheet.open ||
      viewer.open
    )
      return;
    const ms = Math.max(0, Math.min(ts - prev, 48));
    if (!renderer.soft || ms >= 31 || dirty) {
      prev = ts;
      if (!tracking) {
        const target = still || inside ? 0 : 0.000016;
        if (Math.abs(speed - target) > 1e-8)
          speed =
            target +
            (speed - target) * Math.exp(-ms / (coast > ts ? 410 : 170));
        else speed = target;
        turn = (turn + speed * ms + 100) % 1;
      }
      if (dirty || speed !== 0) draw();
    }
    if (dirty || Math.abs(speed) > 1e-8 || (!still && !inside && !tracking))
      wake();
  }
  function wake() {
    if (
      !frame &&
      visible &&
      el.isConnected &&
      !document.hidden &&
      !sheet.open &&
      !viewer.open
    )
      frame = requestAnimationFrame(tick);
  }
  const io = new IntersectionObserver((list) => {
    visible = list[0].isIntersecting;
    prev = performance.now();
    wake();
  });
  io.observe(el);
  const mo = new MutationObserver(wake);
  for (const node of [viewer, sheet])
    mo.observe(node, { attributes: true, attributeFilter: ["open"] });
  document.addEventListener("visibilitychange", wake);
  const pause = () => {
    still = !still;
    wake();
  };
  function choose(x, y) {
    const [u, v] = uv(x, y, pitch),
      j = Math.min(rows.length - 1, Math.floor(v * rows.length)),
      i = Math.floor(((u + turn + 1) % 1) * bands[j]);
    pickRoom(rows[j][i]);
  }
  el.onpointerdown = (e) => {
    if (e.button !== 0) return;
    el.setPointerCapture(e.pointerId);
    tracking = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      t: e.timeStamp,
      d: 0,
    };
    speed = 0;
    parent.classList.add("turning");
  };
  el.onpointerenter = (e) => {
    inside = e.pointerType !== "touch";
    wake();
  };
  el.onpointerleave = () => {
    inside = false;
    wake();
  };
  el.onpointermove = (e) => {
    if (!tracking || tracking.id !== e.pointerId) return;
    const box = el.getBoundingClientRect();
    const dx = e.clientX - tracking.x,
      dy = e.clientY - tracking.y,
      ms = Math.max(8, e.timeStamp - tracking.t),
      s = -dx / (box.width * 2.5);
    tracking = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      t: e.timeStamp,
      d: tracking.d + Math.hypot(dx, dy),
    };
    turn = (turn + s + 10) % 1;
    if (!renderer.soft)
      pitch = Math.min(1.22, Math.max(-1.22, pitch - (dy / box.height) * 2.4));
    speed = Math.max(
      -0.00075,
      Math.min(0.00075, speed * 0.48 + (s / ms) * 0.52),
    );
    dirty = true;
    wake();
  };
  el.onpointerup = el.onpointercancel = (e) => {
    if (!tracking) return;
    const d = tracking.d,
      t = tracking.t;
    tracking = null;
    parent.classList.remove("turning");
    if (e.timeStamp - t > 80 || preference.matches) speed = 0;
    coast = e.timeStamp + 750;
    wake();
    if (d < 7 && e.type === "pointerup") {
      const b = el.getBoundingClientRect();
      choose(
        (2 * (e.clientX - b.left)) / b.width - 1,
        (2 * (e.clientY - b.top)) / b.height - 1,
      );
    }
  };
  el.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      turn = (turn + (e.key === "ArrowLeft" ? -1 : 1) / 7 + 1) % 1;
      dirty = true;
      wake();
    }
    if (e.key === "Enter") {
      e.preventDefault();
      choose(0, 0);
    }
    if (e.key === " ") {
      e.preventDefault();
      pause();
    }
  };
  signal.addEventListener(
    "abort",
    () => {
      disposed = true;
      io.disconnect();
      mo.disconnect();
      sizing.disconnect();
      document.removeEventListener("visibilitychange", wake);
      cancelAnimationFrame(frame);
      renderer.free();
      el.onpointerdown =
        el.onpointerup =
        el.onpointerenter =
        el.onpointerleave =
        el.onpointermove =
        el.onpointercancel =
        el.onkeydown =
          null;
    },
    { once: true },
  );
  el.width = el.height = Math.max(1, resolution());
  draw();
  parent.classList.add("ready");
  sharpen();
  wake();
}
