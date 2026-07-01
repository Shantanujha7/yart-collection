const canvas = document.getElementById("terrain-canvas");
const gl = canvas.getContext("webgl", { antialias: true, alpha: false });

const pointer = { x: 0.5, y: 0.5, easedX: 0.5, easedY: 0.5 };
let scrollProgress = 0;
const deliverySection = document.querySelector("#timeline");
const deliverySteps = [...document.querySelectorAll(".delivery-roadmap article")];
const deliveryVisuals = [...document.querySelectorAll(".delivery-visuals .delivery-visual")];
const creepyButtons = [...document.querySelectorAll(".creepy-button")];
let deliveryStep = 0;

window.addEventListener("pointermove", (event) => {
  pointer.x = event.clientX / Math.max(window.innerWidth, 1);
  pointer.y = event.clientY / Math.max(window.innerHeight, 1);
  document.documentElement.style.setProperty("--cursor-x", `${pointer.x * 100}%`);
  document.documentElement.style.setProperty("--cursor-y", `${pointer.y * 100}%`);
  updateCreepyButtonEyes(event.clientX, event.clientY);
});

window.addEventListener(
  "scroll",
  () => {
    const max = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
    scrollProgress = window.scrollY / max;
    updateDeliveryExperience();
  },
  { passive: true }
);

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const updateCreepyButtonEyes = (clientX, clientY) => {
  creepyButtons.forEach((button) => {
    const eyes = button.querySelector(".creepy-eyes");
    if (!eyes) {
      return;
    }

    const rect = eyes.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const dx = clamp((clientX - centerX) / 28, -3.2, 3.2);
    const dy = clamp((clientY - centerY) / 24, -3.2, 3.2);

    button.style.setProperty("--eye-x", `${dx}px`);
    button.style.setProperty("--eye-y", `${dy}px`);
  });
};

creepyButtons.forEach((button) => {
  button.addEventListener("pointerleave", () => {
    button.style.setProperty("--eye-x", "0px");
    button.style.setProperty("--eye-y", "0px");
  });
});

const setDeliveryStep = (step) => {
  deliveryStep = step;

  deliverySteps.forEach((item, index) => {
    item.classList.toggle("is-active", index === deliveryStep);
    item.classList.toggle("is-complete", index < deliveryStep);
  });

  deliveryVisuals.forEach((item, index) => {
    item.classList.toggle("is-active", index === deliveryStep);
  });
};

const updateDeliveryExperience = () => {
  if (!deliverySection || !deliverySteps.length) {
    return;
  }

  const rect = deliverySection.getBoundingClientRect();
  const start = window.innerHeight * 0.22;
  const travel = Math.max(rect.height - window.innerHeight * 0.62, 1);
  const progress = clamp((start - rect.top) / travel, 0, 1);
  const step = Math.min(deliverySteps.length - 1, Math.floor(progress * deliverySteps.length));

  document.documentElement.style.setProperty("--delivery-progress", `${progress * 100}%`);
  setDeliveryStep(step);
};

window.addEventListener("resize", updateDeliveryExperience);
updateDeliveryExperience();

const deliveryLoop = () => {
  updateDeliveryExperience();
  requestAnimationFrame(deliveryLoop);
};

requestAnimationFrame(deliveryLoop);

if (gl) {
  const vertexSource = `
    precision highp float;

    attribute vec2 a_grid;

    uniform mat4 u_matrix;
    uniform float u_time;
    uniform vec2 u_pointer;
    uniform float u_scroll;

    varying float v_height;
    varying float v_ridge;
    varying float v_depth;
    varying vec3 v_world;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float value = 0.0;
      float amp = 0.55;
      mat2 rot = mat2(0.82, -0.57, 0.57, 0.82);

      for (int i = 0; i < 6; i++) {
        value += amp * noise(p);
        p = rot * p * 2.03 + 1.71;
        amp *= 0.52;
      }

      return value;
    }

    float summit(vec2 p, vec2 center, float radius, float lift) {
      float d = length((p - center) / radius);
      return pow(max(0.0, 1.0 - d), 2.8) * lift;
    }

    void main() {
      vec2 p = a_grid;
      float t = u_time * 0.055;
      vec2 drift = (u_pointer - 0.5) * vec2(0.24, -0.18);

      float base = fbm(p * 2.2 + drift + vec2(t, -t * 0.7));
      float detail = fbm(p * 7.8 + vec2(-t * 1.8, t * 0.9));
      float ridges = abs(base * 2.0 - 1.0);
      float height = base * 2.45 + detail * 0.86;
      height += summit(p, vec2(0.24, -0.18), 0.88, 2.15);
      height += summit(p, vec2(-0.55, 0.34), 0.74, 1.55);
      height += summit(p, vec2(0.72, 0.58), 0.58, 1.08);
      height += smoothstep(-1.0, 0.95, p.y) * 0.95;
      height -= 1.95;

      vec3 pos = vec3(p.x * 9.2, height, p.y * 11.4);
      pos.x += sin((p.y + u_time * 0.025) * 7.0) * 0.08;
      pos.y += sin((p.x - p.y + u_time * 0.04) * 8.0) * 0.055;

      v_height = height;
      v_ridge = ridges;
      v_depth = smoothstep(-8.0, 9.8, pos.z);
      v_world = pos;

      gl_Position = u_matrix * vec4(pos, 1.0);
    }
  `;

  const fragmentSource = `
    precision highp float;

    varying float v_height;
    varying float v_ridge;
    varying float v_depth;
    varying vec3 v_world;

    uniform float u_time;
    uniform vec2 u_pointer;

    void main() {
      float contour = abs(fract((v_height + v_world.z * 0.028) * 2.8) - 0.5);
      float contourLine = 1.0 - smoothstep(0.024, 0.048, contour);
      float slope = smoothstep(0.12, 0.88, v_ridge);
      float summitLight = smoothstep(0.88, 2.9, v_height);
      float near = 1.0 - v_depth;

      vec3 ink = vec3(0.018, 0.035, 0.024);
      vec3 pine = vec3(0.070, 0.135, 0.085);
      vec3 moss = vec3(0.365, 0.390, 0.255);
      vec3 brass = vec3(0.720, 0.530, 0.270);
      vec3 snow = vec3(0.780, 0.735, 0.610);
      vec3 fog = vec3(0.090, 0.130, 0.095);

      vec3 color = mix(ink, pine, 0.75 - v_depth * 0.35);
      color = mix(color, moss, slope * 0.34);
      color = mix(color, snow, summitLight * 0.18);
      color += contourLine * mix(moss, brass, summitLight) * (0.32 + near * 0.2);

      float scan = smoothstep(0.014, 0.0, abs(sin((v_world.x + v_world.z + u_time * 0.8) * 1.7)));
      color += scan * brass * 0.018;
      color = mix(color, fog, smoothstep(0.38, 1.0, v_depth) * 0.62);

      float edgeFade = smoothstep(8.8, 6.0, abs(v_world.x));
      float alphaShade = 0.42 + edgeFade * 0.58;
      color *= alphaShade;

      gl_FragColor = vec4(color, 1.0);
    }
  `;

  const markerVertexSource = `
    precision highp float;

    attribute vec3 a_position;
    uniform mat4 u_matrix;
    uniform float u_time;

    varying float v_pulse;

    void main() {
      v_pulse = 0.5 + 0.5 * sin(u_time * 2.4 + a_position.x * 1.7);
      gl_Position = u_matrix * vec4(a_position, 1.0);
      gl_PointSize = 7.0 + v_pulse * 5.0;
    }
  `;

  const markerFragmentSource = `
    precision highp float;

    varying float v_pulse;

    void main() {
      vec2 p = gl_PointCoord - 0.5;
      float d = length(p);
      float core = 1.0 - smoothstep(0.05, 0.18, d);
      float ring = smoothstep(0.35, 0.25, d) * smoothstep(0.13, 0.2, d);
      vec3 brass = vec3(0.82, 0.66, 0.36);
      vec3 mist = vec3(0.9, 0.92, 0.84);
      float alpha = core + ring * (0.55 + v_pulse * 0.35);

      if (alpha < 0.03) {
        discard;
      }

      gl_FragColor = vec4(mix(brass, mist, core), alpha);
    }
  `;

  const compileShader = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) || "Shader compile failed");
    }

    return shader;
  };

  const makeProgram = (vertex, fragment) => {
    const program = gl.createProgram();
    gl.attachShader(program, compileShader(gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, compileShader(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || "WebGL program link failed");
    }

    return program;
  };

  const terrainProgram = makeProgram(vertexSource, fragmentSource);
  const markerProgram = makeProgram(markerVertexSource, markerFragmentSource);

  const gridSize = 118;
  const vertices = [];
  const indices = [];

  for (let y = 0; y <= gridSize; y += 1) {
    for (let x = 0; x <= gridSize; x += 1) {
      vertices.push((x / gridSize) * 2 - 1, (y / gridSize) * 2 - 1);
    }
  }

  for (let y = 0; y < gridSize; y += 1) {
    for (let x = 0; x < gridSize; x += 1) {
      const i = y * (gridSize + 1) + x;
      indices.push(i, i + 1, i + gridSize + 1, i + 1, i + gridSize + 2, i + gridSize + 1);
    }
  }

  const vertexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);

  const indexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

  const markerPositions = new Float32Array([
    2.1, 2.8, -1.9,
    -5.0, 1.9, 3.9,
    6.3, 1.35, 6.6,
    -1.4, 1.2, -6.5,
    4.6, 1.45, 1.5,
  ]);
  const markerBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, markerBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, markerPositions, gl.STATIC_DRAW);

  const terrainAttributes = {
    grid: gl.getAttribLocation(terrainProgram, "a_grid"),
  };
  const terrainUniforms = {
    matrix: gl.getUniformLocation(terrainProgram, "u_matrix"),
    time: gl.getUniformLocation(terrainProgram, "u_time"),
    pointer: gl.getUniformLocation(terrainProgram, "u_pointer"),
    scroll: gl.getUniformLocation(terrainProgram, "u_scroll"),
  };
  const markerAttributes = {
    position: gl.getAttribLocation(markerProgram, "a_position"),
  };
  const markerUniforms = {
    matrix: gl.getUniformLocation(markerProgram, "u_matrix"),
    time: gl.getUniformLocation(markerProgram, "u_time"),
  };

  const perspective = (fov, aspect, near, far) => {
    const f = 1 / Math.tan(fov / 2);
    const nf = 1 / (near - far);
    return [
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0,
    ];
  };

  const normalize = (v) => {
    const length = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / length, v[1] / length, v[2] / length];
  };

  const subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  const lookAt = (eye, target, up) => {
    const zAxis = normalize(subtract(eye, target));
    const xAxis = normalize(cross(up, zAxis));
    const yAxis = cross(zAxis, xAxis);

    return [
      xAxis[0], yAxis[0], zAxis[0], 0,
      xAxis[1], yAxis[1], zAxis[1], 0,
      xAxis[2], yAxis[2], zAxis[2], 0,
      -dot(xAxis, eye), -dot(yAxis, eye), -dot(zAxis, eye), 1,
    ];
  };

  const multiply = (a, b) => {
    const out = new Array(16).fill(0);

    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        for (let i = 0; i < 4; i += 1) {
          out[col * 4 + row] += a[i * 4 + row] * b[col * 4 + i];
        }
      }
    }

    return out;
  };

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.floor(window.innerWidth * ratio);
    const height = Math.floor(window.innerHeight * ratio);

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
  };

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0.018, 0.035, 0.024, 1);

  window.addEventListener("resize", resize);

  const render = (time) => {
    resize();

    const seconds = time * 0.001;
    pointer.easedX += (pointer.x - pointer.easedX) * 0.045;
    pointer.easedY += (pointer.y - pointer.easedY) * 0.045;
    document.documentElement.style.setProperty(
      "--tilt-x",
      `${(0.5 - pointer.x) * 24}deg`
    );
    document.documentElement.style.setProperty(
      "--tilt-y",
      `${(pointer.y - 0.5) * 14}deg`
    );
    document.documentElement.style.setProperty(
      "--shift-x",
      `${(pointer.x - 0.5) * 34}px`
    );
    document.documentElement.style.setProperty(
      "--shift-y",
      `${(pointer.y - 0.5) * 24}px`
    );
    document.documentElement.style.setProperty(
      "--scene-tilt-x",
      `${(0.5 - pointer.easedX) * 5.2}deg`
    );
    document.documentElement.style.setProperty(
      "--scene-tilt-y",
      `${(pointer.easedY - 0.5) * 3.8}deg`
    );
    document.documentElement.style.setProperty(
      "--scene-tilt-x-soft",
      `${(0.5 - pointer.easedX) * 2.4}deg`
    );
    document.documentElement.style.setProperty(
      "--scene-tilt-y-soft",
      `${(pointer.easedY - 0.5) * 1.8}deg`
    );
    document.documentElement.style.setProperty(
      "--scene-shift-x",
      `${(pointer.easedX - 0.5) * 8}px`
    );
    document.documentElement.style.setProperty(
      "--scene-shift-y",
      `${(pointer.easedY - 0.5) * 6}px`
    );

    const aspect = canvas.width / Math.max(canvas.height, 1);
    const orbit = (pointer.easedX - 0.5) * 0.48 + Math.sin(seconds * 0.08) * 0.08;
    const lift = (0.5 - pointer.easedY) * 1.15;
    const scrollLift = scrollProgress * 1.4;
    const eye = [
      Math.sin(orbit) * 8.0,
      5.8 + lift + scrollLift,
      -12.2 + Math.cos(orbit) * 2.8,
    ];
    const target = [
      (pointer.easedX - 0.5) * 2.2,
      0.55 + scrollProgress * 0.4,
      1.0 + scrollProgress * 2.8,
    ];
    const projection = perspective(Math.PI / 3.05, aspect, 0.1, 60);
    const view = lookAt(eye, target, [0, 1, 0]);
    const matrix = new Float32Array(multiply(projection, view));

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.useProgram(terrainProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.enableVertexAttribArray(terrainAttributes.grid);
    gl.vertexAttribPointer(terrainAttributes.grid, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.uniformMatrix4fv(terrainUniforms.matrix, false, matrix);
    gl.uniform1f(terrainUniforms.time, seconds);
    gl.uniform2f(terrainUniforms.pointer, pointer.easedX, pointer.easedY);
    gl.uniform1f(terrainUniforms.scroll, scrollProgress);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);

    gl.useProgram(markerProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, markerBuffer);
    gl.enableVertexAttribArray(markerAttributes.position);
    gl.vertexAttribPointer(markerAttributes.position, 3, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(markerUniforms.matrix, false, matrix);
    gl.uniform1f(markerUniforms.time, seconds);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    requestAnimationFrame(render);
  };
  requestAnimationFrame(render);
} else {
  canvas.style.background =
    "linear-gradient(135deg, #17281b 0%, #08120d 48%, #050906 100%)";
}

/* ==========================================================================
   Ultra-Premium Polish: Interactions & Effects
   ========================================================================== */

// 1. Custom Cursor Logic
const cursor = document.querySelector('.custom-cursor');
const cursorRing = document.querySelector('.custom-cursor-ring');

if (cursor && cursorRing) {
  let mouseX = 0;
  let mouseY = 0;
  let ringX = 0;
  let ringY = 0;

  window.addEventListener('pointermove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    
    // Immediate update for dot
    cursor.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;
  });

  // Lerp loop for the ring (smooth trailing effect)
  const renderCursor = () => {
    ringX += (mouseX - ringX) * 0.35;
    ringY += (mouseY - ringY) * 0.35;
    cursorRing.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
    requestAnimationFrame(renderCursor);
  };
  requestAnimationFrame(renderCursor);

  // Hover states
  const interactables = document.querySelectorAll('a, button, .creepy-button');
  interactables.forEach(el => {
    el.addEventListener('mouseenter', () => document.body.classList.add('cursor-hover'));
    el.addEventListener('mouseleave', () => document.body.classList.remove('cursor-hover'));
  });
}

// 2. Spotlight Hover on Cards
const cards = document.querySelectorAll('.program-card, .concept-card');
cards.forEach(card => {
  card.addEventListener('pointermove', (e) => {
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    card.style.setProperty('--mouse-x', `${x}px`);
    card.style.setProperty('--mouse-y', `${y}px`);
  });
});

// 3. Scroll Reveal Observer
const revealElements = document.querySelectorAll('.reveal-on-scroll');
const revealObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('reveal-active');
      observer.unobserve(entry.target);
    }
  });
}, {
  rootMargin: '0px 0px -100px 0px',
  threshold: 0
});

revealElements.forEach(el => revealObserver.observe(el));
