import * as THREE from 'three';
import { SVGLoader } from './assets/SVGLoader.js';

const canvas = document.querySelector('#coins');
const stage = document.querySelector('#coin-stage');
const interactionSurface = stage.closest('.hero') || stage;
const fallback = document.querySelector('.coin-fallback');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const pointerHint = matchMedia('(min-width: 601px) and (hover: hover) and (pointer: fine)');
function updateDescription() {
  const description = 'Four sculptural metal coins representing Figma, Framer, Shopify and AI.';
  stage.setAttribute('aria-label', description + (pointerHint.matches && !reduced.matches ? ' Move your pointer to explore their surfaces.' : ''));
}
updateDescription();
pointerHint.addEventListener('change', updateDescription);
reduced.addEventListener('change', updateDescription);

async function buildCoins() {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(31, 1, .1, 100);

  // Contrasting studio cards create a moving silver highlight and a dark reflection
  // across the coloured metal. A flat, bright environment would erase the relief.
  const studio = new THREE.Scene();
  studio.background = new THREE.Color('#66717c');
  function softbox(color, intensity, position, width, height) {
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
    );
    panel.position.set(...position);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  }
  softbox('#fffdf7', 3.2, [-7, 1, 6], 4.5, 13);
  softbox('#ecf2f7', 2.8, [7, 2, 5], 3.2, 12);
  softbox('#fff4e0', 2.0, [0, 7, -1], 8, 3);
  softbox('#e7edf1', 1.9, [-2, -5, 5], 8, 2);
  softbox('#ffffff', 2.8, [-2.4, 1, 9], 2.1, 10);
  softbox('#121c26', .5, [2.0, 0, 8], 2.0, 12);
  let environment;
  function createEnvironment() {
    const generator = new THREE.PMREMGenerator(renderer);
    const next = generator.fromScene(studio, .03);
    scene.environment = next.texture;
    environment?.dispose();
    environment = next;
    generator.dispose();
  }
  createEnvironment();
  scene.add(new THREE.AmbientLight('#e8eced', .24));
  const key = new THREE.DirectionalLight('#fff9eb', 2.7);
  key.position.set(-4, 7, 9);
  const fill = new THREE.DirectionalLight('#e3ecf5', .65);
  fill.position.set(6, -2, 5);
  scene.add(key, fill);

  // A restrained radial machining texture, generated deterministically and used as physical relief.
  const surface = document.createElement('canvas');
  surface.width = surface.height = 1024;
  const surfaceContext = surface.getContext('2d');
  const pixels = surfaceContext.createImageData(1024, 1024);
  let seed = 5214;
  function random() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < pixels.data.length; i += 4) {
    const value = 181 + random() * 41;
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value;
    pixels.data[i + 3] = 255;
  }
  surfaceContext.putImageData(pixels, 0, 0);
  for (let radius = 2; radius < 720; radius += 2 + random() * 1.8) {
    surfaceContext.strokeStyle = `rgba(244,246,247,${.09 + random() * .13})`;
    surfaceContext.lineWidth = .45 + random() * .45;
    surfaceContext.beginPath();
    surfaceContext.arc(512, 512, radius, 0, Math.PI * 2);
    surfaceContext.stroke();
  }
  const grain = new THREE.CanvasTexture(surface);
  grain.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());

  // One row lets the coins sit inside the headline at every viewport width.
  const coinData = [
    { name: 'FIGMA', caption: 'INTERFACE DESIGN', color: '#609d91', mark: '#d6e5df', logo: 'figma', position: [-4.02, .02, .07], tilt: [.035, -.24, -.035], scale: 1 },
    { name: 'FRAMER', caption: 'WEB EXPERIENCES', color: '#276fae', mark: '#dfe5ea', logo: 'framer', position: [-1.34, -.01, -.02], tilt: [-.035, -.13, .025], scale: 1 },
    { name: 'SHOPIFY', caption: 'COMMERCE', color: '#a4a17b', mark: '#e7e3d3', logo: 'shopify', position: [1.34, .015, .04], tilt: [.025, -.20, -.025], scale: 1 },
    { name: 'AI', caption: 'CREATIVE INTELLIGENCE', color: '#555560', mark: '#e4e2e6', logo: 'ai', position: [4.02, -.01, -.03], tilt: [-.02, -.13, .035], scale: 1 }
  ];
  const loader = new SVGLoader();
  const [framerSVG, shopifySVG] = await Promise.all(['framer', 'shopify'].map(async name => {
    const response = await fetch(`./assets/${name}.svg`);
    if (!response.ok) throw new Error(`${name} logo unavailable`);
    return response.text();
  }));
  if (document.fonts) await document.fonts.ready;
  // Separate enamel dies keep the five Figma parts clear at the small inline size.
  const figmaSVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M8 0a4 4 0 0 0 0 8h4V0Z"/><path d="M12 0v8h4a4 4 0 0 0 0-8Z"/><path d="M8 8a4 4 0 0 0 0 8h4V8Z"/><path d="M16 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"/><path d="M8 16a4 4 0 1 0 4 4v-4Z"/></svg>';
  const logoSources = { figma: figmaSVG, framer: framerSVG, shopify: shopifySVG };

  function engravingTexture(name, caption) {
    const textureCanvas = document.createElement('canvas');
    textureCanvas.width = textureCanvas.height = 1024;
    const context = textureCanvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    function arcText(text, radius, span, bottom, size) {
      context.font = `500 ${size}px "Stack Sans Headline", sans-serif`;
      for (let i = 0; i < text.length; i++) {
        const angle = bottom ? Math.PI + span / 2 - i * span / (text.length - 1) : -span / 2 + i * span / (text.length - 1);
        context.save();
        context.translate(512 + Math.sin(angle) * radius, 512 - Math.cos(angle) * radius);
        context.rotate(bottom ? angle - Math.PI : angle);
        context.fillText(text[i], 0, 0);
        context.restore();
      }
    }
    arcText(name, 397, name === 'AI' ? .12 : .57, false, 27);
    arcText(caption, 396, Math.min(1.25, caption.length * .065), true, 16);
    // Two short assay marks, deliberately quieter than the logo and the name.
    context.fillRect(110, 510, 12, 2);
    context.fillRect(902, 510, 12, 2);
    const texture = new THREE.CanvasTexture(textureCanvas);
    texture.anisotropy = grain.anisotropy;
    return texture;
  }
  function ring(radius, tube, z, material) {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, 144), material);
    mesh.position.z = z;
    return mesh;
  }
  const profile = [
    [0, -.18], [1.193, -.18], [1.231, -.17], [1.252, -.145], [1.26, -.108],
    [1.26, .09], [1.252, .126], [1.231, .151], [1.193, .162], [0, .162]
  ].map(([radius, depth]) => new THREE.Vector2(radius, depth));
  const bodyGeometry = new THREE.LatheGeometry(profile, 144);
  bodyGeometry.rotateX(Math.PI / 2);
  // A shallow crown lets the studio reflection travel across the machined face
  // while keeping the coin visually flat.
  const faceGeometry = new THREE.PlaneGeometry(2.376, 2.376, 72, 72);
  const facePosition = faceGeometry.getAttribute('position');
  const faceUV = faceGeometry.getAttribute('uv');
  // Map a square lattice onto a disc, retaining even UVs for the radial machining.
  for (let i = 0; i < facePosition.count; i++) {
    const u = facePosition.getX(i) / 1.188;
    const v = facePosition.getY(i) / 1.188;
    const x = u * Math.sqrt(1 - v * v / 2) * 1.188;
    const y = v * Math.sqrt(1 - u * u / 2) * 1.188;
    const radiusSquared = (x * x + y * y) / (1.188 * 1.188);
    facePosition.setXYZ(i, x, y, .055 * (1 - radiusSquared));
    faceUV.setXY(i, x / 2.376 + .5, y / 2.376 + .5);
  }
  faceGeometry.computeVertexNormals();
  const reedGeometry = new THREE.BoxGeometry(.012, .014, .204);

  function addSVGLogo(group, source, data, front, edge) {
    const svg = loader.parse(source);
    const figmaColors = ['#e95539', '#ee8069', '#9562d9', '#32ace0', '#25ae78'];
    let part = 0;
    for (const path of svg.paths) {
      const faceMaterial = data.logo === 'figma' ? front.clone() : front;
      if (data.logo === 'figma') {
        faceMaterial.color.set(figmaColors[part++]);
        faceMaterial.metalness = .42;
        faceMaterial.roughness = .22;
        faceMaterial.clearcoat = .3;
      }
      for (const shape of SVGLoader.createShapes(path)) {
        const geometry = new THREE.ExtrudeGeometry(shape, {
          depth: 1.15, bevelEnabled: true, bevelSize: .14, bevelThickness: .17,
          bevelSegments: 3, steps: 1, curveSegments: 18
        });
        if (data.logo === 'figma') {
          geometry.computeBoundingBox();
          const center = geometry.boundingBox.getCenter(new THREE.Vector3());
          geometry.translate(-center.x, -center.y, 0);
          geometry.scale(.925, .925, 1);
          geometry.translate(center.x, center.y, 0);
        }
        group.add(new THREE.Mesh(geometry, [faceMaterial, edge]));
      }
    }
    const bounds = new THREE.Box3().setFromObject(group);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    group.children.forEach(mesh => mesh.position.set(-center.x, -center.y, 0));
    const scale = (data.logo === 'shopify' ? 1.44 : 1.40) / Math.max(size.x, size.y);
    group.scale.set(scale, -scale, scale);
  }
  function sparkle(size) {
    const shape = new THREE.Shape();
    shape.moveTo(0, size);
    shape.bezierCurveTo(size * .15, size * .26, size * .26, size * .15, size, 0);
    shape.bezierCurveTo(size * .26, -size * .15, size * .15, -size * .26, 0, -size);
    shape.bezierCurveTo(-size * .15, -size * .26, -size * .26, -size * .15, -size, 0);
    shape.bezierCurveTo(-size * .26, size * .15, -size * .15, size * .26, 0, size);
    return new THREE.ExtrudeGeometry(shape, { depth: .034, bevelEnabled: true, bevelSize: .009, bevelThickness: .009, bevelSegments: 3, steps: 1 });
  }

  const coins = coinData.map(data => {
    const group = new THREE.Group();
    const metal = new THREE.MeshPhysicalMaterial({
      color: data.color, metalness: .93, roughness: .235,
      bumpMap: grain, bumpScale: .011, envMapIntensity: 1.30,
      clearcoat: .12, clearcoatRoughness: .24
    });
    const rim = metal.clone();
    rim.roughness = .12;
    rim.metalness = .94;
    rim.color.lerp(new THREE.Color('#e4e8e7'), .24);
    rim.bumpScale = .0015;
    const inset = metal.clone();
    inset.color.multiplyScalar(.52);
    inset.roughness = .30;
    const front = new THREE.MeshPhysicalMaterial({
      color: data.mark, metalness: .82, roughness: .19,
      bumpMap: grain, bumpScale: .003, envMapIntensity: 1.15
    });
    const edge = metal.clone();
    edge.color.multiplyScalar(.33);
    edge.roughness = .22;
    group.add(new THREE.Mesh(bodyGeometry, metal));
    const face = new THREE.Mesh(faceGeometry, metal);
    face.position.z = .163;
    group.add(face);
    group.add(
      ring(1.222, .024, .151, rim),
      ring(1.164, .012, .168, inset),
      ring(1.132, .009, .169, rim),
      ring(1.222, .018, -.167, rim)
    );
    const reeds = new THREE.InstancedMesh(reedGeometry, inset, 180);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 180; i++) {
      const angle = i / 180 * Math.PI * 2;
      dummy.position.set(Math.cos(angle) * 1.259, Math.sin(angle) * 1.259, -.003);
      dummy.rotation.z = angle - Math.PI / 2;
      dummy.updateMatrix();
      reeds.setMatrixAt(i, dummy.matrix);
    }
    group.add(reeds);
    const engraving = new THREE.Mesh(
      new THREE.PlaneGeometry(2.44, 2.44),
      new THREE.MeshStandardMaterial({
        map: engravingTexture(data.name, data.caption), color: data.logo === 'ai' ? '#c1c6c6' : '#555e60',
        metalness: .9, roughness: .52, transparent: true, depthWrite: false, opacity: .8,
        polygonOffset: true, polygonOffsetFactor: -1
      })
    );
    engraving.position.z = .188;
    group.add(engraving);
    const logo = new THREE.Group();
    if (data.logo === 'ai') {
      const main = new THREE.Mesh(sparkle(.60), [front, edge]);
      main.position.set(-.065, -.035, 0);
      const small = new THREE.Mesh(sparkle(.17), [front, edge]);
      small.position.set(.43, .43, 0);
      logo.add(main, small);
    } else {
      addSVGLogo(logo, logoSources[data.logo], data, front, edge);
    }
    logo.position.z = .215;
    group.add(logo);
    group.position.set(...data.position);
    group.rotation.set(...data.tilt);
    group.scale.setScalar(data.scale);
    group.userData = data;
    scene.add(group);
    return group;
  });

  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 256;
  const shadowContext = shadowCanvas.getContext('2d');
  const gradient = shadowContext.createRadialGradient(128, 128, 5, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(31,38,43,.22)');
  gradient.addColorStop(.42, 'rgba(31,38,43,.08)');
  gradient.addColorStop(1, 'rgba(31,38,43,0)');
  shadowContext.fillStyle = gradient;
  shadowContext.fillRect(0, 0, 256, 256);
  const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
  coins.forEach(coin => {
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.15, 2.8),
      new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: .76 })
    );
    shadow.position.set(coin.position.x + .10, coin.position.y - .12, -.65);
    scene.add(shadow);
  });

  const pointer = { x: 0, y: 0 };
  const state = { x: 0, y: 0, vx: 0, vy: 0 };
  let active = true;
  let contextLost = false;
  let last = performance.now();
  let raf = 0;
  let sized = false;
  function pose(x, y) {
    coins.forEach(coin => {
      const base = coin.userData.tilt;
      coin.rotation.set(base[0] - y * .13, base[1] + x * .20, base[2] + x * .012);
    });
  }
  function render() {
    if (!contextLost && sized) renderer.render(scene, camera);
  }
  function resize() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height || contextLost) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    // Fit the entire interaction envelope, not a guessed device-specific camera distance.
    const bounds = new THREE.Box3();
    for (const x of [-1, 0, 1]) {
      for (const y of [-1, 0, 1]) {
        pose(x, y);
        coins.forEach(coin => bounds.expandByObject(coin));
      }
    }
    pose(state.x, state.y);
    const center = bounds.getCenter(new THREE.Vector3());
    const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const clearance = .97;
    const horizontal = (bounds.max.x - bounds.min.x) / (2 * tangent * camera.aspect * clearance);
    const vertical = (bounds.max.y - bounds.min.y) / (2 * tangent * clearance);
    camera.position.set(center.x, center.y, bounds.max.z + Math.max(horizontal, vertical));
    camera.updateMatrixWorld();
    sized = true;
    render();
  }
  function animate(now) {
    raf = 0;
    if (!active || contextLost || document.hidden) return;
    const dt = Math.min((now - last) / 1000, .033);
    last = now;
    if (!reduced.matches) {
      // Near-critical damping: the metal follows a hand, then comes to rest without a bounce.
      state.vx += ((pointer.x - state.x) * 100 - state.vx * 22) * dt;
      state.vy += ((pointer.y - state.y) * 100 - state.vy * 22) * dt;
      state.x += state.vx * dt;
      state.y += state.vy * dt;
    } else {
      state.x = state.y = state.vx = state.vy = 0;
    }
    const unsettled = Math.abs(state.x - pointer.x) + Math.abs(state.y - pointer.y) + Math.abs(state.vx) + Math.abs(state.vy) > .001;
    if (!unsettled) {
      state.x = pointer.x;
      state.y = pointer.y;
      state.vx = state.vy = 0;
    }
    pose(state.x, state.y);
    render();
    if (unsettled && !reduced.matches) raf = requestAnimationFrame(animate);
  }
  function start() {
    if (!raf && active && !contextLost && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(animate);
    }
  }
  function rest() {
    pointer.x = pointer.y = 0;
    start();
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
  }
  interactionSurface.addEventListener('pointermove', event => {
    if (!finePointer.matches || reduced.matches) return;
    const rect = interactionSurface.getBoundingClientRect();
    pointer.x = THREE.MathUtils.clamp((event.clientX - rect.left) / rect.width * 2 - 1, -1, 1);
    pointer.y = THREE.MathUtils.clamp((event.clientY - rect.top) / rect.height * 2 - 1, -1, 1);
    start();
  });
  interactionSurface.addEventListener('pointerleave', rest);
  interactionSurface.addEventListener('pointercancel', rest);
  window.addEventListener('blur', rest);
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry]) => {
    active = entry.isIntersecting;
    if (active) start();
    else { stop(); pointer.x = pointer.y = 0; }
  }, { rootMargin: '80px' }).observe(stage);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { stop(); pointer.x = pointer.y = 0; }
    else start();
  });
  reduced.addEventListener('change', rest);
  finePointer.addEventListener('change', rest);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    contextLost = true;
    stop();
    canvas.classList.remove('ready');
    fallback?.classList.remove('hidden');
    stage.dataset.rendered = 'fallback';
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    createEnvironment();
    resize();
    canvas.classList.add('ready');
    fallback?.classList.add('hidden');
    stage.dataset.rendered = 'true';
    rest();
  });
  resize();
  canvas.classList.add('ready');
  fallback?.classList.add('hidden');
  stage.dataset.rendered = 'true';
}

buildCoins().catch(error => {
  console.warn('3D hero unavailable; showing the static coin treatment.', error);
  stage.dataset.rendered = 'fallback';
  const hint = document.querySelector('.coin-hint');
  if (hint) hint.textContent = 'Figma · Framer · Shopify · AI';
});
