import * as THREE from 'three';
import { SVGLoader } from './assets/SVGLoader.js';

const canvas = document.querySelector('#skill-coins');
const stage = document.querySelector('#skill-stage');
const fallback = document.querySelector('.skill-fallback');
const motionButton = document.querySelector('#coin-motion');
const activeSkill = document.querySelector('#active-skill');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const fineHover = matchMedia('(hover: hover) and (pointer: fine)');

// Continuous linear travel keeps the belt moving during each featured coin lift.
// Full repeated sets recycle beyond both viewport edges, never in the visible rack.
const TIMING = { rise: .65, hold: 1.05, lower: .8, rest: 2.5 };
const CYCLE = TIMING.rise + TIMING.hold + TIMING.lower + TIMING.rest;
let COUNT = 64;
const PITCH = 1.75;
// A restrained three-quarter view reveals the reeded edge while keeping logos clear.
const SEATED_YAW = Math.PI / 2 - .50;
const CENTER_SLOT = COUNT / 2;
let SPAN = COUNT * PITCH;
const SEATED_Y = .54;
const LIFT = 1.70;

function showFallback() {
  stage?.classList.remove('ready');
  canvas?.classList.remove('ready');
  fallback?.classList.remove('hidden');
  if (fallback) fallback.hidden = false;
  if (stage) stage.dataset.rendered = 'fallback';
  if (motionButton) {
    motionButton.disabled = true;
    motionButton.setAttribute('aria-pressed', 'true');
    motionButton.setAttribute('aria-label', 'Static skill illustration');
    motionButton.dataset.state = 'static';
    const label = motionButton.querySelector('span');
    if (label) label.textContent = 'Static';
  }
}

async function buildConveyor(readPointer, readSweep) {
  if (!canvas || !stage) return;
  const renderer = new THREE.WebGLRenderer({
    canvas, alpha: true, antialias: true, powerPreference: 'low-power'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-8, 8, 2, -2, .1, 90);
  const rig = new THREE.Group();
  scene.add(rig);

  // A product-photography light tent: broad face reflection, narrow rim light,
  // and a cool fill. Light cards are aligned to the coins, not the travel axis.
  const studio = new THREE.Scene();
  studio.background = new THREE.Color('#5e6063');
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = 128; lightCanvas.height = 256;
  const lightContext = lightCanvas.getContext('2d');
  const lightGradient = lightContext.createLinearGradient(0, 0, 128, 0);
  lightGradient.addColorStop(0, '#080808');
  lightGradient.addColorStop(.18, '#b6b6b6');
  lightGradient.addColorStop(.44, '#ffffff');
  lightGradient.addColorStop(.72, '#ededed');
  lightGradient.addColorStop(1, '#080808');
  lightContext.fillStyle = lightGradient;
  lightContext.fillRect(0, 0, 128, 256);
  const lightTexture = new THREE.CanvasTexture(lightCanvas);
  function softbox(color, intensity, position, width, height) {
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(intensity), map: lightTexture,
        side: THREE.DoubleSide, toneMapped: false
      })
    );
    panel.position.set(...position);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  }
  softbox('#fafbff', 4.5, [6, -1.3, 9.3], 5, 11);
  softbox('#edf5ff', 3.4, [8, 5, 2], 1.4, 10);
  softbox('#e9edf4', 1.3, [-4, 4, 8], 6, 8);
  softbox('#ffffff', 2.6, [0, 8, -1], 10, 4);
  softbox('#dce6f0', .9, [8, 0, -7], 7, 10);
  let environment;
  function createEnvironment() {
    const generator = new THREE.PMREMGenerator(renderer);
    const next = generator.fromScene(studio, .04);
    scene.environment = next.texture;
    environment?.dispose();
    environment = next;
    generator.dispose();
  }
  createEnvironment();
  scene.add(new THREE.AmbientLight('#f4f5f7', .22));
  const key = new THREE.DirectionalLight('#fafbff', 2.8);
  key.position.set(8, 7, 9);
  const fill = new THREE.DirectionalLight('#d9e8ff', .9);
  fill.position.set(6, 1, -8);
  scene.add(key, fill);

  let seed = 15467;
  function random() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = grainCanvas.height = 1024;
  const grainContext = grainCanvas.getContext('2d');
  const pixels = grainContext.createImageData(1024, 1024);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const value = 119 + random() * 18;
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value;
    pixels.data[i + 3] = 255;
  }
  grainContext.putImageData(pixels, 0, 0);
  for (let radius = 1; radius < 725; radius += .9 + random() * 1.1) {
    grainContext.strokeStyle = `rgba(235,239,243,${.1 + random() * .16})`;
    grainContext.lineWidth = .5 + random() * .35;
    grainContext.beginPath();
    grainContext.arc(512, 512, radius, 0, Math.PI * 2);
    grainContext.stroke();
  }
  const grain = new THREE.CanvasTexture(grainCanvas);
  grain.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = roughCanvas.height = 1024;
  const roughContext = roughCanvas.getContext('2d');
  roughContext.fillStyle = '#c8c8c8';
  roughContext.fillRect(0, 0, 1024, 1024);
  roughContext.globalAlpha = .55;
  roughContext.drawImage(grainCanvas, 0, 0);
  const faceRoughness = new THREE.CanvasTexture(roughCanvas);
  faceRoughness.anisotropy = grain.anisotropy;
  // Circular tangent directions give the machined face a fine radial sheen.
  const directionData = new Uint8Array(256 * 256 * 4);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const angle = Math.atan2(y - 127.5, x - 127.5);
    const i = (y * 256 + x) * 4;
    directionData[i] = Math.round(127.5 - Math.sin(angle) * 127.5);
    directionData[i + 1] = Math.round(127.5 + Math.cos(angle) * 127.5);
    directionData[i + 2] = 255; directionData[i + 3] = 255;
  }
  const radialDirection = new THREE.DataTexture(directionData, 256, 256);
  radialDirection.needsUpdate = true;
  radialDirection.minFilter = radialDirection.magFilter = THREE.LinearFilter;

  // Directional brushing catches a broad highlight on the seamless aluminium.
  const brushCanvas = document.createElement('canvas');
  brushCanvas.width = brushCanvas.height = 512;
  const brushContext = brushCanvas.getContext('2d');
  brushContext.fillStyle = '#bcbcbc';
  brushContext.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y++) {
    const value = Math.round(164 + random() * 56);
    brushContext.fillStyle = `rgb(${value},${value},${value})`;
    brushContext.fillRect(0, y, 512, 1);
  }
  const brushing = new THREE.CanvasTexture(brushCanvas);
  brushing.wrapS = brushing.wrapT = THREE.RepeatWrapping;
  brushing.anisotropy = grain.anisotropy;

  const skills = [
    { name: 'Figma', stamp: 'FIGMA', caption: 'INTERFACE DESIGN', logo: 'figma', color: '#438b74', mark: '#ecede2' },
    { name: 'Framer', stamp: 'FRAMER', caption: 'WEB EXPERIENCES', logo: 'framer', color: '#246cb7', mark: '#eef3ef' },
    { name: 'Shopify', stamp: 'SHOPIFY', caption: 'COMMERCE', logo: 'shopify', color: '#b8ad72', mark: '#f6f1d4' },
    { name: 'Gemini', stamp: 'GEMINI', caption: 'AI EXPLORATION', logo: 'googlegemini', color: '#60517f', mark: '#ded3f1' },
    { name: 'Photoshop', stamp: 'PHOTOSHOP', caption: 'IMAGE MAKING', logo: 'adobephotoshop', color: '#263f5b', mark: '#68b7e8' },
    { name: 'Illustrator', stamp: 'ILLUSTRATOR', caption: 'VECTOR DESIGN', logo: 'adobeillustrator', color: '#72502b', mark: '#ffbd68' },
    { name: 'Blender', stamp: 'BLENDER', caption: '3D EXPLORATION', logo: 'blender', color: '#c0b7a5', mark: '#d97632' },
    { name: 'Webflow', stamp: 'WEBFLOW', caption: 'WEB EXPERIENCES', logo: 'webflow', color: '#285ea5', mark: '#edf2f3' }
  ];
  const loader = new SVGLoader();
  const svgSources = Object.fromEntries(await Promise.all(skills.map(async ({ logo }) => {
    const response = await fetch(`./assets/coin-logos/${logo}.svg`);
    if (!response.ok) throw new Error(`Cannot load ${logo} coin die`);
    return [logo, await response.text()];
  })));
  if (document.fonts) await document.fonts.ready;

  const profile = [
    [0, -.185], [.938, -.185], [.980, -.177], [1.003, -.152], [1.012, -.119],
    [1.012, .115], [1.003, .146], [.980, .171], [.938, .180], [0, .180]
  ].map(([radius, depth]) => new THREE.Vector2(radius, depth));
  const bodyGeometry = new THREE.LatheGeometry(profile, 112);
  bodyGeometry.rotateX(Math.PI / 2);
  // A shallow crowned face produces real highlight falloff instead of a flat disc.
  const faceGeometry = new THREE.LatheGeometry(Array.from({length: 29}, (_, i) => {
    const radius = .944 * (1 - i / 28);
    return new THREE.Vector2(radius, .182 + .076 * (1 - (radius / .944) ** 2));
  }), 112);
  faceGeometry.rotateX(Math.PI / 2);
  // Lathe UVs stretch texture around each profile segment. Planar UVs keep the
  // concentric machining marks physically centered on the face.
  const facePositions = faceGeometry.attributes.position;
  const faceUVs = faceGeometry.attributes.uv;
  for (let i = 0; i < facePositions.count; i++) {
    faceUVs.setXY(i, facePositions.getX(i) / 1.888 + .5, facePositions.getY(i) / 1.888 + .5);
  }
  faceGeometry.computeTangents();
  const rimGeometry = new THREE.TorusGeometry(.976, .026, 10, 112);
  const innerRingGeometry = new THREE.TorusGeometry(.915, .009, 6, 112);
  const reedGeometry = new THREE.BoxGeometry(.014, .017, .260);
  const faceRingGeometry = new THREE.TorusGeometry(.855, .004, 5, 112);
  const engravingGeometry = new THREE.PlaneGeometry(1.94, 1.94);

  function engravingTexture(data) {
    const surface = document.createElement('canvas');
    surface.width = surface.height = 512;
    const ctx = surface.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    function arcText(text, radius, span, bottom, size) {
      ctx.font = `600 ${size}px "Stack Sans Headline", sans-serif`;
      for (let i = 0; i < text.length; i++) {
        const fraction = text.length > 1 ? i / (text.length - 1) : .5;
        const angle = bottom ? Math.PI + span / 2 - fraction * span : -span / 2 + fraction * span;
        ctx.save();
        ctx.translate(256 + Math.sin(angle) * radius, 256 - Math.cos(angle) * radius);
        ctx.rotate(bottom ? angle - Math.PI : angle);
        ctx.fillText(text[i], 0, 0);
        ctx.restore();
      }
    }
    arcText(data.stamp, 209, Math.max(.12, data.stamp.length * .10), false, 18);
    arcText(data.caption, 209, Math.min(1.27, data.caption.length * .065), true, 11);
    ctx.fillRect(42, 255, 8, 1.5);
    ctx.fillRect(462, 255, 8, 1.5);
    const texture = new THREE.CanvasTexture(surface);
    texture.anisotropy = grain.anisotropy;
    return texture;
  }
  // Keep each vendor's artwork intact: the browser renders SVG fills, overlapping
  // paths and gradients. The resulting color map is applied to real beveled dies.
  const logoArt = Object.fromEntries(await Promise.all(skills.map(async data => {
    const svg = svgSources[data.logo];
    const shapes = loader.parse(svg).paths.flatMap(path => SVGLoader.createShapes(path));
    const outline = new THREE.ShapeGeometry(shapes, 24);
    outline.computeBoundingBox();
    const bounds = outline.boundingBox.clone();
    outline.dispose();
    const width = bounds.max.x - bounds.min.x;
    const height = bounds.max.y - bounds.min.y;
    let artwork = svg;
    if (data.logo === 'googlegemini') {
      const response = await fetch('./assets/coin-logos/googlegemini-artwork.svg');
      if (!response.ok) throw new Error('Cannot load Gemini color artwork');
      artwork = await response.text();
    }
    const root = new DOMParser().parseFromString(artwork, 'image/svg+xml').documentElement;
    root.setAttribute('viewBox', `${bounds.min.x} ${bounds.min.y} ${width} ${height}`);
    const resolution = 1024;
    const pixelWidth = Math.round(resolution * width / Math.max(width, height));
    const pixelHeight = Math.round(resolution * height / Math.max(width, height));
    root.setAttribute('width', String(pixelWidth));
    root.setAttribute('height', String(pixelHeight));
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)], {type: 'image/svg+xml'}));
    const image = new Image();
    try {
      image.src = url;
      await image.decode();
    } finally { URL.revokeObjectURL(url); }
    const texture = new THREE.Texture(image);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = grain.anisotropy;
    texture.needsUpdate = true;
    return [data.logo, {shapes, bounds, width, height, texture, image}];
  })));
  function svgDie(data, edge, enamel) {
    const {shapes, bounds, width, height, image} = logoArt[data.logo];
    const group = new THREE.Group();
    const relief = new THREE.Group();
    // Preserve optical balance while leaving a generous ring of metal around each mark.
    const extent = .76 * ({figma: 1.24, framer: 1.20, shopify: 1.24, googlegemini: 1.20,
      adobephotoshop: 1.12, adobeillustrator: 1.12, blender: 1.35, webflow: 1.36}[data.logo]);
    const scale = extent / Math.max(width, height);
    const centerX = (bounds.min.x + bounds.max.x) / 2;
    const centerY = (bounds.min.y + bounds.max.y) / 2;
    // Raised lettering sits just above the app tile / bag, retaining the exact
    // source layers. The offsets are shallow enough to read as a single die.
    const layerHeights = {
      adobephotoshop: [0, .012, .012], adobeillustrator: [0, .012, .012, .012],
      shopify: [0, .001, .010], blender: [0, .010, .004]
    }[data.logo];
    for (const [index, shape] of shapes.entries()) {
      const bevel = .006 / scale;
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: (.075 + (layerHeights?.[index] ?? index * .0003)) / scale,
        bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel,
        bevelThickness: .009 / scale, bevelSegments: 3, steps: 1, curveSegments: 24
      });
      // An inward bevel preserves the original outer contour and narrow gaps.
      // Shared planar UVs also preserve artwork alignment across overlapping paths.
      const positions = geometry.attributes.position;
      const uvs = geometry.attributes.uv;
      for (let i = 0; i < positions.count; i++) {
        uvs.setXY(i, (positions.getX(i) - bounds.min.x) / width,
          1 - (positions.getY(i) - bounds.min.y) / height);
      }
      const mesh = new THREE.Mesh(geometry, [enamel, edge]);
      mesh.position.set(-centerX, -centerY, 0);
      relief.add(mesh);
    }
    relief.scale.set(scale, -scale, scale);
    group.add(relief);

    // Bake only the soft occlusion from the unchanged artwork alpha. This shadow
    // follows the crown, grounding the die without a floating rectangular decal.
    const padding = 64;
    const mask = document.createElement('canvas');
    mask.width = image.naturalWidth; mask.height = image.naturalHeight;
    const maskContext = mask.getContext('2d');
    maskContext.drawImage(image, 0, 0);
    maskContext.globalCompositeOperation = 'source-in';
    maskContext.fillStyle = '#000000';
    maskContext.fillRect(0, 0, mask.width, mask.height);
    const shadowSurface = document.createElement('canvas');
    shadowSurface.width = mask.width + padding * 2;
    shadowSurface.height = mask.height + padding * 2;
    const shadowContext = shadowSurface.getContext('2d');
    shadowContext.filter = 'blur(10px)';
    shadowContext.globalAlpha = .38;
    shadowContext.drawImage(mask, padding + 14, padding + 20);
    shadowContext.filter = 'blur(3px)';
    shadowContext.globalAlpha = .30;
    shadowContext.drawImage(mask, padding, padding);
    const shadowTexture = new THREE.CanvasTexture(shadowSurface);
    shadowTexture.anisotropy = grain.anisotropy;
    const pixelSize = extent / 1024;
    const shadowGeometry = new THREE.PlaneGeometry(
      width * scale + padding * 2 * pixelSize,
      height * scale + padding * 2 * pixelSize, 40, 40);
    const shadowPositions = shadowGeometry.attributes.position;
    for (let i = 0; i < shadowPositions.count; i++) {
      const x = shadowPositions.getX(i), y = shadowPositions.getY(i) + .08;
      shadowPositions.setZ(i, .182 + .076 * (1 - (x * x + y * y) / (.944 ** 2)) - .209 + .0015);
    }
    shadowGeometry.computeVertexNormals();
    group.add(new THREE.Mesh(shadowGeometry, new THREE.MeshBasicMaterial({
      map: shadowTexture, transparent: true, depthWrite: false,
      toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1
    })));
    return group;
  }
  // Derive the silver die from the original logo sample so the fade needs
  // one texture, one material and one draw of the moving logo throughout.
  function blendLogoFinish(shader, brandMix) {
    shader.uniforms.uBrandMix = brandMix;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uBrandMix;')
      .replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment.replace(
        'diffuseColor *= sampledDiffuseColor;', `
          vec3 printed = sRGBTransferOETF(sampledDiffuseColor).rgb;
          float grey = 72.0 / 255.0 + 0.60 * dot(printed, vec3(0.2126, 0.7152, 0.0722));
          vec3 silver = sRGBTransferEOTF(vec4(vec3(grey), 1.0)).rgb;
          sampledDiffuseColor.rgb = mix(silver, sampledDiffuseColor.rgb, uBrandMix);
          diffuseColor *= sampledDiffuseColor;
        `))
      .replace('#include <tonemapping_fragment>', `
        #ifdef TONE_MAPPING
          gl_FragColor.rgb = mix(toneMapping(gl_FragColor.rgb), gl_FragColor.rgb, uBrandMix);
        #endif
      `);
  }
  const silverMetal = new THREE.Color('#b9bec4');
  const silverRimLight = new THREE.Color('#edf0f4');
  const brandRimLight = new THREE.Color('#edf0eb');
  const silverEdge = new THREE.Color('#858d96');
  const bevelLight = new THREE.Color('#dce4e4');
  const silverStamp = new THREE.Color('#41464c');
  const silverEnamel = new THREE.Color('#737980');
  const brandEnamel = new THREE.Color().setScalar(.78);
  const prototypes = skills.map(data => {
    const group = new THREE.Group();
    const metal = new THREE.MeshPhysicalMaterial({
      metalness: .94, roughness: .29, envMapIntensity: 1.08,
      bumpMap: grain, bumpScale: .006, clearcoat: .12, clearcoatRoughness: .24
    });
    const rim = metal.clone();
    rim.roughness = .15;
    rim.envMapIntensity = 1.3;
    rim.bumpScale = .001;
    const recess = metal.clone();
    recess.roughness = .34;
    const dieEdge = rim.clone();
    dieEdge.name = 'logo-bevel';
    dieEdge.roughness = .24;
    dieEdge.envMapIntensity = 1.05;
    group.add(new THREE.Mesh(bodyGeometry, metal));
    const satin = metal.clone();
    satin.roughness = .46;
    satin.roughnessMap = faceRoughness;
    satin.bumpScale = .009;
    satin.anisotropy = .42;
    satin.anisotropyMap = radialDirection;
    satin.clearcoat = .04;
    const face = new THREE.Mesh(faceGeometry, satin);
    group.add(face);
    const rimMesh = new THREE.Mesh(rimGeometry, rim);
    rimMesh.name = 'front-rim';
    rimMesh.position.z = .164;
    const innerRing = new THREE.Mesh(innerRingGeometry, recess);
    innerRing.position.z = .187;
    group.add(rimMesh, innerRing);
    const faceRing = new THREE.Mesh(faceRingGeometry, rim);
    faceRing.position.z = .200;
    const backRim = new THREE.Mesh(rimGeometry, rim);
    backRim.position.z = -.160;
    group.add(faceRing, backRim);
    const reeds = new THREE.InstancedMesh(reedGeometry, recess, 144);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 144; i++) {
      const angle = i / 144 * Math.PI * 2;
      dummy.position.set(Math.cos(angle) * 1.012, Math.sin(angle) * 1.012, -.003);
      dummy.rotation.z = angle - Math.PI / 2;
      dummy.updateMatrix();
      reeds.setMatrixAt(i, dummy.matrix);
    }
    group.add(reeds);
    const ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(.004, .016, .002), rim, 120);
    for (let i = 0; i < 120; i++) {
      const angle = i / 120 * Math.PI * 2;
      dummy.position.set(Math.sin(angle) * .887, Math.cos(angle) * .887, .196);
      dummy.rotation.z = -angle;
      dummy.scale.set(1, i % 5 === 0 ? 1.5 : .65, 1);
      dummy.updateMatrix();
      ticks.setMatrixAt(i, dummy.matrix);
    }
    group.add(ticks);
    const engraving = new THREE.Mesh(engravingGeometry, new THREE.MeshStandardMaterial({
      map: engravingTexture(data),
      metalness: .55, roughness: .5, transparent: true, depthWrite: false, opacity: .94
    }));
    engraving.position.z = .213;
    group.add(engraving);
    const artwork = logoArt[data.logo];
    const enamel = new THREE.MeshPhysicalMaterial({
      map: artwork.texture, roughness: .30, bumpMap: grain, clearcoatRoughness: .22
    });
    const brandMetal = new THREE.Color(data.color);
    const brandEdge = brandMetal.clone().lerp(bevelLight, .55);
    const lightStamp = ['googlegemini', 'adobephotoshop', 'webflow'].includes(data.logo);
    const brandStamp = new THREE.Color(lightStamp ? '#c6d1d4' : '#344a4b');
    const die = svgDie(data, dieEdge, enamel);
    // A small optical offset keeps the complete mark clear of the foreground rail.
    die.position.y = .08;
    // The lower sidewalls intersect the face, so the emboss grows out of the coin.
    die.position.z = .209;
    group.add(die);
    return {
      group,
      palette: {brandMetal, brandEdge, brandStamp},
      surfaces: {enamel, metal, satin, rim, dieEdge, recess, engraving: engraving.material}
    };
  });

  // A substantial machined base with recessed panels, fasteners and guide rails.
  // The body stays continuous below the panel joints, filling down to the footer.
  const aluminium = new THREE.MeshPhysicalMaterial({
    color: '#b8c0c1', metalness: .88, roughness: .34, envMapIntensity: 1.3,
    bumpMap: brushing, bumpScale: .006, clearcoat: .06
  });
  const polished = new THREE.MeshStandardMaterial({ color: '#dfe6e5', metalness: .98, roughness: .19 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#3b4549', metalness: .8, roughness: .36 });
  const slotMaterial = new THREE.MeshStandardMaterial({ color: '#505b60', metalness: .65, roughness: .46 });
  const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
  function box(parent, material, size, position) {
    const mesh = new THREE.Mesh(boxGeometry, material);
    mesh.scale.set(...size);
    mesh.position.set(...position);
    parent.add(mesh);
    return mesh;
  }
  const railLength = SPAN + 2.4;
  const crossSection = new THREE.Shape();
  crossSection.moveTo(-1.34, -12);
  crossSection.lineTo(1.34, -12);
  crossSection.lineTo(1.34, -.06);
  crossSection.quadraticCurveTo(1.34, .07, 1.20, .07);
  crossSection.lineTo(1.10, .07);
  crossSection.lineTo(1.04, -.28);
  crossSection.lineTo(-1.04, -.28);
  crossSection.lineTo(-1.10, .07);
  crossSection.lineTo(-1.20, .07);
  crossSection.quadraticCurveTo(-1.34, .07, -1.34, -.06);
  crossSection.closePath();
  const plinthGeometry = new THREE.ExtrudeGeometry(crossSection, { depth: 1, bevelEnabled: false, curveSegments: 12 });
  plinthGeometry.translate(0, 0, -.5);
  const plinth = new THREE.Mesh(plinthGeometry, aluminium);
  plinth.scale.z = railLength;
  rig.add(plinth);
  const rails = [plinth];
  rails.push(box(rig, slotMaterial, [2.08, .024, railLength], [0, -.265, 0]));
  rails.push(box(rig, polished, [.045, .018, railLength], [1.18, .073, 0]));
  rails.push(box(rig, polished, [.045, .018, railLength], [-1.18, .073, 0]));
  // Two fine horizontal machining lines, never repeated compartment dividers.
  rails.push(box(rig, darkMetal, [.004, .012, railLength], [1.342, -.16, 0]));
  rails.push(box(rig, polished, [.004, .008, railLength], [1.342, -.19, 0]));

  // Restore the earlier mechanical detail as wider, stationary service panels.
  // Repeated parts share geometry and are instanced to keep draw calls bounded.
  const insetMetal = aluminium.clone();
  insetMetal.color.multiplyScalar(.76);
  insetMetal.roughness = .42;
  rails.push(box(rig, darkMetal, [.028, .052, railLength], [1.355, -.28, 0]));
  rails.push(box(rig, polished, [.032, .022, railLength], [1.359, -.325, 0]));
  rails.push(box(rig, darkMetal, [.024, .036, railLength], [1.354, -1.20, 0]));
  rails.push(box(rig, polished, [.034, .024, railLength], [1.358, -1.245, 0]));
  const screwGeometry = new THREE.CylinderGeometry(.047, .047, .016, 24);
  screwGeometry.rotateZ(Math.PI / 2);
  const socketGeometry = new THREE.CylinderGeometry(.065, .065, .009, 24);
  socketGeometry.rotateZ(Math.PI / 2);
  const baseDetailMeshes = [];
  function detailInstances(geometry, material, transforms) {
    const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
    const part = new THREE.Object3D();
    transforms.forEach(({position, scale = [1, 1, 1]}, i) => {
      part.position.set(...position);
      part.scale.set(...scale);
      part.updateMatrix();
      mesh.setMatrixAt(i, part.matrix);
    });
    rig.add(mesh);
    baseDetailMeshes.push(mesh);
  }
  function detailBase() {
    baseDetailMeshes.forEach(mesh => { rig.remove(mesh); mesh.dispose(); });
    baseDetailMeshes.length = 0;
    const panels = [], seams = [], sockets = [], screws = [], drives = [], grooves = [];
    const moduleWidth = PITCH * 3;
    const half = Math.ceil((SPAN + 4) / moduleWidth / 2);
    for (let i = -half; i <= half; i++) {
      const z = i * moduleWidth;
      panels.push({position:[1.345, -.76, z], scale:[.012, .71, moduleWidth - .15]});
      seams.push({position:[1.358, -.76, z - moduleWidth / 2], scale:[.012, .78, .018]});
      for (const end of [-1, 1]) {
        const boltZ = z + end * (moduleWidth / 2 - .20);
        sockets.push({position:[1.361, -.51, boltZ]});
        screws.push({position:[1.370, -.51, boltZ]});
        drives.push({position:[1.380, -.51, boltZ], scale:[.004, .009, .045]});
      }
      for (let j = 0; j < 5; j++) {
        grooves.push({position:[1.356, -.88, z + (j - 2) * .12], scale:[.014, .14, .025]});
      }
    }
    detailInstances(boxGeometry, insetMetal, panels);
    detailInstances(boxGeometry, darkMetal, seams);
    detailInstances(socketGeometry, darkMetal, sockets);
    detailInstances(screwGeometry, polished, screws);
    detailInstances(boxGeometry, darkMetal, drives);
    detailInstances(boxGeometry, darkMetal, grooves);
  }
  detailBase();

  // Move a narrow studio reflection around the front rim as it passes the light.
  function makeLiftRim(material, lift) {
    const finish = material.clone();
    finish.color = material.color;
    finish.onBeforeCompile = shader => {
      shader.uniforms.uCoinLift = lift;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vRimPosition;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRimPosition = position.xy;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vRimPosition;\nuniform float uCoinLift;')
        .replace('#include <opaque_fragment>', `
          float angle = mix(2.68, .84, uCoinLift);
          vec2 lightDirection = vec2(cos(angle), sin(angle));
          float alignment = max(dot(normalize(vRimPosition), lightDirection), 0.0);
          float glint = pow(alignment, 62.0) + .24 * pow(alignment, 15.0);
          outgoingLight += vec3(.90, .95, 1.0) * glint * uCoinLift;
          #include <opaque_fragment>
        `);
    };
    return finish;
  }

  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 128;
  const shadowContext = shadowCanvas.getContext('2d');
  const shadowGradient = shadowContext.createRadialGradient(64, 64, 0, 64, 64, 64);
  shadowGradient.addColorStop(0, 'rgba(5,10,14,.94)');
  shadowGradient.addColorStop(.24, 'rgba(5,10,14,.78)');
  shadowGradient.addColorStop(.54, 'rgba(5,10,14,.31)');
  shadowGradient.addColorStop(.80, 'rgba(5,10,14,.055)');
  shadowGradient.addColorStop(1, 'rgba(5,10,14,0)');
  shadowContext.fillStyle = shadowGradient;
  shadowContext.fillRect(0, 0, 128, 128);
  const shadowTexture = new THREE.CanvasTexture(shadowCanvas);

  // Follow the visible lips and the recessed slot. A flat shadow on the slot
  // floor alone is hidden behind the front lip at this low camera angle.
  const shadowGeometry = new THREE.BufferGeometry();
  const positions = [], uvs = [], indices = [];
  const receiverProfile = [
    // X across the channel, Y on the rail, V through the soft shadow.
    [-1.32, .045, 0], [-1.20, .085, .22], [-1.096, .078, .24],
    [-1.036, -.248, .28], [0, -.248, .50], [1.036, -.248, .67],
    [1.096, .078, .70], [1.20, .085, .73], [1.29, .054, .78],
    [1.337, -.004, .88], [1.344, -.105, 1]
  ];
  for (const [x, y, v] of receiverProfile) {
    const n = positions.length / 3;
    positions.push(x, y, -1, x, y, 1);
    uvs.push(0, v, 1, v);
    if (n > 0) indices.push(n - 2, n - 1, n, n, n - 1, n + 1);
  }
  shadowGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shadowGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  shadowGeometry.setIndex(indices);

  const coins = [];
  const coinFinishes = [];
  const screenPosition = new THREE.Vector3();
  const rimLight = new THREE.Color();
  let finishTarget = stage.dataset.coinVersion === 'colourful' ? 1 : 0;
  let sweep = null;
  const contactShadows = [];
  const hoverStates = [];
  const pickMeshes = [];
  // Low-poly picking meshes never enter the rendered scene.
  const pickGeometry = new THREE.CylinderGeometry(1.015, 1.015, .40, 24);
  pickGeometry.rotateX(Math.PI / 2);
  const pickMaterial = new THREE.MeshBasicMaterial();
  const seatProxy = new THREE.Mesh(pickGeometry, pickMaterial);
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const projectedTop = new THREE.Vector3();
  const cameraUp = new THREE.Vector3();
  // Critical damping (mass 1, stiffness 100, damping 20): the solid coin eases
  // into place without a bounce and carries its velocity through interruptions.
  const HOVER_FREQUENCY = 10;
  const HOVER_REST_DISTANCE = .0005;
  const HOVER_REST_SPEED = .005;
  function extendBelt(count) {
    for (let i = coins.length; i < count; i++) {
      const skillIndex = ((i - CENTER_SLOT) % skills.length + skills.length) % skills.length;
      const {group, palette, surfaces} = prototypes[skillIndex];
      const coin = group.clone(true);
      // Each belt position needs its own finish even when two copies of one
      // brand are on screen. Geometry, textures and shader programs stay shared.
      const finish = {palette, mix: {value: -1}};
      const copies = new Map();
      for (const [name, original] of Object.entries(surfaces)) {
        finish[name] = original.clone();
        copies.set(original, finish[name]);
      }
      finish.enamel.onBeforeCompile = shader => blendLogoFinish(shader, finish.mix);
      coin.traverse(part => {
        if (Array.isArray(part.material)) {
          part.material = part.material.map(material => copies.get(material) || material);
        } else if (copies.has(part.material)) {
          part.material = copies.get(part.material);
        }
      });
      const rimLift = {value: 0};
      coin.getObjectByName('front-rim').material = makeLiftRim(finish.rim, rimLift);
      const bevel = finish.dieEdge;
      coinFinishes.push(finish);
      applyCoinFinish(finish, finishTarget);
      coin.userData.skill = skills[skillIndex];
      coin.scale.z = .98;
      rig.add(coin);
      coins.push(coin);
      hoverStates.push({ value: 0, velocity: 0, target: 0, bevel, rimLift });
      const pick = new THREE.Mesh(pickGeometry, pickMaterial);
      pick.userData.coinIndex = i;
      pickMeshes.push(pick);
      const shadow = new THREE.Mesh(shadowGeometry, new THREE.MeshBasicMaterial({
        map: shadowTexture, transparent: true, depthWrite: false, toneMapped: false
      }));
      rig.add(shadow);
      contactShadows.push(shadow);
    }
  }
  extendBelt(COUNT);

  let elapsed = .70; // The first rendered frame already features a raised Figma coin.
  let userPaused = false;
  let intersecting = true;
  let contextLost = false;
  let sized = false;
  let raf = 0;
  let last = 0;
  let currentName = '';
  let hovered = -1;
  let pointerInside = false;
  let tapRelease;
  let touchPress = false;
  let pointerDirty = false;
  let hoverMoving = false;
  // Standard ease-in-out cubic, solved for its x coordinate rather than treated
  // as a polynomial approximation. Only the featured lift eases; the belt stays linear.
  function easeCurve(t, x1 = .77, x2 = .175, y1 = 0, y2 = 1) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let lower = 0;
    let upper = 1;
    let u = t;
    for (let i = 0; i < 12; i++) {
      const inverse = 1 - u;
      const x = 3 * inverse * inverse * u * x1 + 3 * inverse * u * u * x2 + u * u * u;
      if (x < t) lower = u;
      else upper = u;
      u = (lower + upper) / 2;
    }
    return 3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;
  }
  function setHovered(index) {
    if (hovered === index) return;
    hovered = index;
    hoverStates.forEach((state, i) => {
      const target = i === index ? 1 : 0;
      if (target !== state.target) {
        state.target = target;
        hoverMoving = true;
      }
    });
    if (index >= 0) {
      stage.dataset.hoveredSkill = coins[index].userData.skill.name.toLowerCase();
      if (pointerInside && pointerDirty) stage.dispatchEvent(new CustomEvent('portfolio:coin-hover', { bubbles: true, detail: { pan: pointer.x } }));
    }
    else delete stage.dataset.hoveredSkill;
    canvas.style.cursor = index >= 0 ? 'pointer' : '';
  }
  function clearHover(immediate = false) {
    clearTimeout(tapRelease);
    pointerInside = false;
    pointerDirty = false;
    setHovered(-1);
    if (immediate) {
      hoverStates.forEach(state => {
        state.value = state.velocity = state.target = 0;
      });
      hoverMoving = false;
    } else start();
  }
  function pickCoin() {
    raycaster.setFromCamera(pointer, camera);
    // The front wall hides the bottom of every seated coin.
    const visibleHit = hits => hits.find(hit => hit.point.y > .09);
    const hit = visibleHit(raycaster.intersectObjects(pickMeshes, false));
    let index = hit ? hit.object.userData.coinIndex : -1;
    if (hovered >= 0) {
      // Retain its original footprint while it lifts, avoiding hover flicker.
      // A nearer neighboring coin can still take over naturally.
      seatProxy.position.set(0, SEATED_Y, coins[hovered].position.z);
      seatProxy.rotation.set(0, SEATED_YAW, 0);
      seatProxy.scale.copy(coins[hovered].scale);
      seatProxy.updateMatrixWorld(true);
      const seatHit = visibleHit(raycaster.intersectObject(seatProxy, false));
      if (seatHit && (!hit || seatHit.distance <= hit.distance + .001)) index = hovered;
    }
    setHovered(index);
    pointerDirty = false;
  }
  function stepHover(dt) {
    hoverMoving = false;
    hoverStates.forEach(state => {
      const offset = state.value - state.target;
      if (Math.abs(offset) <= HOVER_REST_DISTANCE && Math.abs(state.velocity) <= HOVER_REST_SPEED) {
        state.value = state.target;
        state.velocity = 0;
        return;
      }
      // Analytic spring integration stays consistent at 30, 60 and 120 Hz.
      const decay = Math.exp(-HOVER_FREQUENCY * dt);
      const momentum = state.velocity + HOVER_FREQUENCY * offset;
      state.value = state.target + (offset + momentum * dt) * decay;
      state.velocity = (state.velocity - HOVER_FREQUENCY * momentum * dt) * decay;
      hoverMoving = true;
    });
  }
  function pose(time) {
    const cycle = Math.floor(time / CYCLE);
    const phase = time % CYCLE;
    const lowerStart = TIMING.rise + TIMING.hold;
    const lowerEnd = lowerStart + TIMING.lower;
    let lift = 0;
    if (phase < TIMING.rise) lift = easeCurve(phase / TIMING.rise);
    else if (phase < lowerStart) lift = 1;
    else if (phase < lowerEnd) lift = 1 - easeCurve((phase - lowerStart) / TIMING.lower);
    // Positive world Z travels left in this camera. Keep velocity constant
    // across lift phases and modulo boundaries; only offscreen slots recycle.
    const travel = time / CYCLE;
    const selected = THREE.MathUtils.euclideanModulo(CENTER_SLOT - cycle, COUNT);
    for (let i = 0; i < COUNT; i++) {
      const unwrapped = (i - CENTER_SLOT + travel) * PITCH;
      const z = THREE.MathUtils.euclideanModulo(unwrapped + SPAN / 2, SPAN) - SPAN / 2;
      const state = hoverStates[i];
      if (Math.abs(z - coins[i].position.z) > SPAN / 2) {
        state.value = state.velocity = state.target = 0;
        if (hovered === i) setHovered(-1);
      }
      let hoverHeight = 0;
      if (state.value > 0) {
        projectedTop.set(0, SEATED_Y + 1.10, z).project(camera);
        const room = (1 - projectedTop.y) * (camera.top - camera.bottom) / (2 * cameraUp.y) - .08;
        hoverHeight = state.value * Math.max(0, Math.min(LIFT, room));
      }
      const autoHeight = i === selected ? lift * LIFT : 0;
      // Blend the two lifts without the velocity kink of Math.max at crossover.
      // A fully hovered coin stays raised when its automatic feature ends.
      const height = autoHeight + hoverHeight * (1 - autoHeight / LIFT);
      const reveal = height / LIFT;
      state.rimLift.value = reveal;
      state.bevel.envMapIntensity = 1.05 + .60 * reveal;
      state.bevel.roughness = .24 - .07 * reveal;
      coins[i].position.set(0, SEATED_Y + height, z);
      // A small turn catches the studio light as a coin rises; no idle wobble.
      coins[i].rotation.set(-.025 * reveal, SEATED_YAW + .11 * reveal, -.015 * reveal);
      pickMeshes[i].position.copy(coins[i].position);
      pickMeshes[i].quaternion.copy(coins[i].quaternion);
      pickMeshes[i].scale.copy(coins[i].scale);
      pickMeshes[i].updateMatrixWorld(true);
      contactShadows[i].position.z = z;
      const spread = reveal * (2 - reveal);
      contactShadows[i].scale.z = .77 + .78 * spread;
      contactShadows[i].material.opacity = .76 / (1 + 2.6 * spread);
    }
    const name = coins[hovered >= 0 ? hovered : selected].userData.skill.name;
    if (name !== currentName) {
      currentName = name;
      if (activeSkill) activeSkill.textContent = name;
      stage.dataset.activeSkill = name.toLowerCase();
    }
    stage.dataset.phase = phase < TIMING.rise ? 'rising' : phase < lowerStart ? 'held' : phase < lowerEnd ? 'lowering' : 'flowing';
  }
  function render() {
    if (!sized || contextLost) return;
    if (sweep && intersecting && !document.hidden && !reducedMotion.matches) {
      const radius = sweep.radiusAt();
      const rect = canvas.getBoundingClientRect();
      for (let i = 0; i < coins.length; i++) {
        screenPosition.copy(coins[i].position).applyMatrix4(rig.matrixWorld).project(camera);
        const x = rect.left + (screenPosition.x + 1) * .5 * rect.width;
        const y = rect.top + (1 - screenPosition.y) * .5 * rect.height;
        const distance = Math.hypot(x - sweep.x, y - sweep.y);
        applyCoinFinish(coinFinishes[i], sweep.coverageAt(distance, radius));
      }
    }
    renderer.render(scene, camera);
  }
  function applyCoinFinish(finish, mix) {
    if (finish.mix.value === mix) return;
    finish.mix.value = mix;
    const {palette, enamel, metal, satin, rim, dieEdge, recess, engraving} = finish;
    rimLight.lerpColors(silverRimLight, brandRimLight, mix);
    metal.color.lerpColors(silverMetal, palette.brandMetal, mix);
    satin.color.copy(metal.color);
    rim.color.copy(metal.color).lerp(rimLight, .64);
    recess.color.copy(metal.color).multiplyScalar(.58);
    dieEdge.color.lerpColors(silverEdge, palette.brandEdge, mix);
    engraving.color.lerpColors(silverStamp, palette.brandStamp, mix);
    enamel.color.lerpColors(silverEnamel, brandEnamel, mix);
    enamel.metalness = THREE.MathUtils.lerp(.94, .08, mix);
    enamel.envMapIntensity = THREE.MathUtils.lerp(.82, .38, mix);
    enamel.specularIntensity = THREE.MathUtils.lerp(1, .28, mix);
    enamel.bumpScale = THREE.MathUtils.lerp(.002, 0, mix);
    enamel.clearcoat = THREE.MathUtils.lerp(.04, .06, mix);
  }
  function setFinish(finish, currentSweep) {
    finishTarget = finish === 'colourful' ? 1 : 0;
    sweep = reducedMotion.matches ? null : currentSweep;
    if (!sweep) {
      for (const finish of coinFinishes) applyCoinFinish(finish, finishTarget);
    }
    if (!intersecting || document.hidden || contextLost) return;
    render();
    if (sweep) start();
  }
  function resize() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height || contextLost) return;
    clearHover(true);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    // Frame the coins at their original scale, then reveal more of the base below.
    const baseReveal = parseFloat(getComputedStyle(stage).paddingBottom) || 0;
    const coinFrameHeight = height - baseReveal;
    const aspect = width / coinFrameHeight;
    const viewHeight = aspect < 1.5 ? 4.65 : 4.6;
    // Enough complete logo sets to keep recycling beyond even ultrawide views.
    const needed = Math.ceil((viewHeight * aspect / .78 + 10) / (PITCH * skills.length)) * skills.length;
    if (needed > COUNT) {
      COUNT = needed;
      SPAN = COUNT * PITCH;
      extendBelt(COUNT);
      rails.forEach(rail => { rail.scale.z = SPAN + 2.4; });
      detailBase();
      pose(reducedMotion.matches ? .70 : elapsed);
    }
    camera.left = -viewHeight * aspect / 2;
    camera.right = viewHeight * aspect / 2;
    camera.top = viewHeight / 2;
    camera.bottom = -viewHeight / 2 - viewHeight * baseReveal / coinFrameHeight;
    const target = new THREE.Vector3(0, aspect < 1.5 ? 1.25 : 1.0, 0);
    // Look square across the Z travel axis: the rail stays level at every width.
    // A slight elevation reveals the machined top without a diagonal horizon.
    camera.position.copy(target).add(new THREE.Vector3(10, 1.2, 0).multiplyScalar(1.8));
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    cameraUp.setFromMatrixColumn(camera.matrixWorld, 1);
    pose(elapsed);
    sized = true;
    render();
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  }
  function canAnimate() {
    return !reducedMotion.matches && intersecting && !document.hidden && !contextLost &&
      (!userPaused || pointerDirty || hoverMoving || sweep !== null);
  }
  function frame(now) {
    raf = 0;
    if (!canAnimate()) return;
    const dt = last ? Math.min((now - last) / 1000, .05) : 0;
    last = now;
    if (!userPaused) elapsed += dt;
    pose(elapsed);
    if (pointerInside) pickCoin();
    stepHover(dt);
    pose(elapsed);
    render();
    if (canAnimate()) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  function start() {
    if (!raf && canAnimate()) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  }
  function resume() {
    if (!sized || contextLost) return;
    pose(elapsed);
    render();
    start();
  }
  function updateButton() {
    if (!motionButton) return;
    const isStatic = reducedMotion.matches;
    motionButton.disabled = isStatic || contextLost;
    motionButton.setAttribute('aria-pressed', String(userPaused || isStatic));
    motionButton.setAttribute('aria-label', isStatic ? 'Motion reduced: static skill illustration' : userPaused ? 'Play skill animation' : 'Pause skill animation');
    motionButton.dataset.state = isStatic ? 'static' : userPaused ? 'paused' : 'playing';
    const label = motionButton.querySelector('[data-motion-label], [data-motion-text], .coin-motion-label, span');
    if (label) label.textContent = isStatic ? 'Motion off' : userPaused ? 'Play' : 'Pause';
  }
  function updatePointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1,
      -(event.clientY - rect.top) / rect.height * 2 + 1);
    pointerDirty = true;
  }
  function trackPointer(event) {
    if (event.pointerType === 'touch' || !fineHover.matches || reducedMotion.matches || contextLost) return;
    clearTimeout(tapRelease);
    updatePointer(event);
    pointerInside = true;
    start();
  }
  // Native click distinguishes a completed tap from a swipe. Pick once so
  // the raised coin travels with the belt instead of selecting its neighbour.
  canvas.addEventListener('pointerdown', event => {
    touchPress = event.isPrimary && (event.pointerType === 'touch' || event.pointerType === 'pen');
  }, { passive: true });
  canvas.addEventListener('click', event => {
    if (!touchPress) return;
    touchPress = false;
    if (reducedMotion.matches || contextLost || !sized) return;
    clearTimeout(tapRelease);
    pointerInside = false;
    updatePointer(event);
    pickCoin();
    if (hovered >= 0) {
      stage.dispatchEvent(new CustomEvent('portfolio:coin-tap', { bubbles: true, detail: { pan: pointer.x } }));
      tapRelease = setTimeout(clearHover, 1400);
    }
    start();
  });
  canvas.addEventListener('pointermove', trackPointer, { passive: true });
  canvas.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch') clearHover(); });
  canvas.addEventListener('pointercancel', () => {
    touchPress = false;
    clearHover();
  });
  window.addEventListener('blur', () => clearHover());
  window.addEventListener('scroll', () => clearHover(), { passive: true });
  fineHover.addEventListener('change', () => {
    clearHover(true);
    pose(elapsed);
    render();
    start();
  });
  motionButton?.addEventListener('click', () => {
    if (reducedMotion.matches || contextLost) return;
    userPaused = !userPaused;
    updateButton();
    stop();
    start();
  });
  reducedMotion.addEventListener('change', () => {
    clearHover(true);
    stop();
    if (reducedMotion.matches) {
      sweep = null;
      for (const finish of coinFinishes) applyCoinFinish(finish, finishTarget);
      elapsed = .70;
      pose(elapsed);
      render();
    }
    updateButton();
    start();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { clearHover(true); stop(); }
    else resume();
  });
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stage);
  const intersectionObserver = new IntersectionObserver(([entry]) => {
    intersecting = entry.isIntersecting;
    if (intersecting) resume();
    else { clearHover(true); stop(); }
  });
  intersectionObserver.observe(stage);
  window.addEventListener('pagehide', () => { clearHover(true); stop(); });
  window.addEventListener('pageshow', resume);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    contextLost = true;
    clearHover(true);
    stop();
    showFallback();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    createEnvironment();
    pose(reducedMotion.matches ? .70 : elapsed);
    resize();
    markReady();
    updateButton();
    start();
  });
  function markReady() {
    stage.classList.add('ready');
    canvas.classList.add('ready');
    fallback?.classList.add('hidden');
    if (fallback) fallback.hidden = true;
    stage.dataset.rendered = 'true';
  }
  stage.dataset.direction = 'right-to-left';
  stage.setAttribute('aria-label', 'An endless right-to-left metal coin conveyor featuring Figma, Framer, Shopify, Gemini, Photoshop, Illustrator, Blender and Webflow. Tap or hover over a coin to raise it while the belt keeps moving.');
  if (activeSkill) activeSkill.removeAttribute('aria-live');
  sweep = reducedMotion.matches ? null : readSweep();
  pose(elapsed);
  resize();
  updateButton();
  markReady();
  const pending = readPointer();
  if (pending && document.elementFromPoint(pending.clientX, pending.clientY) === canvas) trackPointer(pending);
  start();
  return setFinish;
}

export function startConveyor(readPointer, readSweep) {
  return buildConveyor(readPointer, readSweep).catch(error => {
    console.warn('Skill conveyor unavailable; showing the static illustration.', error);
    showFallback();
  });
}
