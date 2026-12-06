import * as THREE from './three.module.min.js';

// The same seed keeps the masonry, gravel and planting stable on each visit.
function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function surface(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const random = randomSequence(137);
  const pixels = ctx.createImageData(256, 256);
  const roughness = { gravel: 58, stone: 16, wood: 12, grass: 48, paving: 22 }[kind];
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const grain = kind === 'wood' ? 16 * Math.sin(x * .58 + Math.sin(y * .04) * .48) : 0;
      const value = 230 + grain - random() * roughness;
      pixels.data.set([value, value, value, 255], (256 * y + x) * 4);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  if (kind === 'grass' || kind === 'gravel') texture.repeat.set(6, 6);
  return texture;
}

function glassTexture(winter) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  const tones = winter ? ['#d7803b', '#ffcf72', '#fff0b2', '#e29641'] :
    ['#385664', '#7e9da3', '#435e5e', '#20383b'];
  [0, .43, .67, 1].forEach((stop, index) => sky.addColorStop(stop, tones[index]));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 256, 384);
  const random = randomSequence(478);
  if (!winter) {
    ctx.fillStyle = 'rgba(16,39,41,.39)';
    for (let i = 0; i < 35; i++) {
      const x = random() * 256;
      const y = 87 + random() * 136;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 22, 270);
      ctx.lineTo(x - 22, 270);
      ctx.fill();
      ctx.fillRect(x - 1, y + 110, 2, 250);
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,.09)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(128, 0);
  ctx.lineTo(0, 335);
  ctx.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function contactShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(26,37,38,.42)');
  gradient.addColorStop(.59, 'rgba(26,37,38,.23)');
  gradient.addColorStop(1, 'rgba(26,37,38,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(23, 16), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(-.25, -.54, -.1);
  return shadow;
}

export function createModel() {
  const random = randomSequence(217);
  const model = new THREE.Group();
  const roof = new THREE.Group();
  const winterOnly = new THREE.Group();
  model.add(roof, winterOnly, contactShadow());
  const textures = Object.fromEntries(['stone', 'wood', 'paving', 'gravel', 'grass'].map(name => [name, surface(name)]));
  const dayGlass = glassTexture(false);
  const nightGlass = glassTexture(true);
  const material = (color, map = null) => new THREE.MeshStandardMaterial({ color, map, roughness: .84 });
  const stone = material('#fffdf4', textures.stone);
  const stoneJoint = material('#c4c4bb');
  const concrete = material('#b9b7ad', textures.paving);
  const paver = material('#e3e1d8', textures.paving);
  const grass = material('#a7b78b', textures.grass);
  const gravel = material('#93968f', textures.gravel);
  const roofing = material('#acafa9', textures.gravel);
  const metal = material('#242b2e');
  const timber = material('#bc8450', textures.wood);
  const oak = material('#dbac74', textures.wood);
  const shadowWood = material('#533e2c');
  const white = material('#f2eee3');
  const linen = material('#c4b7a5');
  const charcoal = material('#505d5f');
  const amber = material('#d48747');
  const leaves = ['#496952', '#63826b', '#779075', '#849c75'].map(color => material(color));
  const snow = material('#f8fcff');
  const glass = new THREE.MeshBasicMaterial({ map: dayGlass, transparent: true, opacity: .78, depthWrite: false });
  const lamps = new THREE.MeshBasicMaterial({ color: '#ffe1a3' });
  const ornaments = ['#ffb646', '#fff0be', '#f37a4a'].map(color => new THREE.MeshBasicMaterial({ color }));

  // One draw call per shape, material and moving group, including the individual battens.
  const batches = new Map();
  const cube = new THREE.BoxGeometry();
  const cylinder = new THREE.CylinderGeometry(.5, .5, 1, 20);
  const cone = new THREE.ConeGeometry(.5, 1, 9);
  const crown = new THREE.DodecahedronGeometry(.5, 0);
  const sphere = new THREE.SphereGeometry(.5, 8, 6);
  const transform = new THREE.Object3D();
  function add(shape, finish, x, y, z, width, height, depth, parent = model, rotation = 0, tilt = 0) {
    const key = [parent.id, shape.id, finish.id].join('/');
    if (!batches.has(key)) batches.set(key, { parent, shape, finish, matrices: [] });
    transform.position.set(x, y, z);
    transform.scale.set(width, height, depth);
    transform.rotation.set(tilt, rotation, 0);
    transform.updateMatrix();
    batches.get(key).matrices.push(transform.matrix.clone());
  }
  const box = (finish, ...args) => add(cube, finish, ...args);
  const round = (finish, ...args) => add(cylinder, finish, ...args);

  // Floating site, foundation, front approach and timber terrace.
  box(charcoal, 0, -.36, 0, 15.1, .19, 10.8);
  box(concrete, 0, -.20, 0, 15.2, .21, 10.9);
  box(grass, 0, -.07, 0, 15.2, .12, 10.9);
  box(gravel, 0, .01, -.55, 11.66, .055, 6.97);
  box(concrete, 0, .13, -.58, 11.1, .26, 6.47);
  box(oak, 0, .27, -.58, 10.95, .04, 6.35);
  box(shadowWood, -2.65, .12, 3.28, 5.85, .23, 1.85);
  for (let i = 0; i < 35; i++) box(i % 4 ? oak : timber, -5.48 + i * .166, .246, 3.28, .158, .035, 1.85);
  for (let i = 0; i < 3; i++) box(paver, 2.25, .05 + i * .073, 3.61 - i * .35, 3.22, .115 + i * .04, .4);
  for (let i = 0; i < 3; i++) box(paver, 2.25, .025, 4.02 + i * .47, 3.22, .06, .42);

  // Stone wall panels have actual recessed joints that pick up light at oblique angles.
  function masonry(x, z, width, height, side = false, base = .26) {
    box(stoneJoint, x, base + height / 2, z, side ? .23 : width, height, side ? width : .23);
    const rows = Math.max(1, Math.round(height / .57));
    const cols = Math.max(1, Math.round(width / 1.17));
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const offset = (col + .5) * width / cols - width / 2;
        box(stone, x + (side ? 0 : offset), base + (row + .5) * height / rows, z + (side ? offset : 0),
          side ? .25 : width / cols - .012, height / rows - .012, side ? width / cols - .012 : .25);
      }
    }
  }
  function glazing(x, z, width, panes, side = false, height = 2.8) {
    const base = .29;
    const beam = (offset, y, span, h, d, finish) => box(finish, x + (side ? 0 : offset), y,
      z + (side ? offset : 0), side ? d : span, h, side ? span : d);
    for (let i = 0; i < panes; i++) {
      const centre = (i + .5) * width / panes - width / 2;
      beam(centre, base + height / 2, width / panes - .025, height - .05, .018, glass);
    }
    for (let i = 0; i <= panes; i++) beam(i * width / panes - width / 2, base + height / 2, .065, height, .11, metal);
    for (const y of [base + .03, base + height - .03]) beam(0, y, width, .075, .11, metal);
  }
  masonry(0, -3.67, 10.98, 2.87);
  masonry(-5.39, -1.92, 3.58, 2.87, true);
  glazing(-5.39, 1.10, 2.46, 2, true);
  glazing(-2.55, 2.31, 5.70, 4);
  masonry(.50, 2.31, .40, 2.87);
  masonry(5.40, -2.44, 2.44, 3.49, true);
  glazing(5.40, .26, 2.96, 2, true, 3.35);
  masonry(5.40, 2.16, .90, 3.49, true);
  masonry(4.57, 2.49, 1.80, 3.49);
  box(shadowWood, 2.19, 2.01, 1.77, 3.04, 3.48, .14);
  for (let i = 0; i < 38; i++) box(i % 4 ? timber : oak, .71 + i * .080, 2.01, 1.86, .055, 3.47, .08);
  box(metal, 2.43, 1.60, 1.94, 1.48, 2.65, .085);
  box(timber, 2.43, 1.59, 1.994, 1.32, 2.55, .04);
  box(metal, 2.88, 1.55, 2.043, .035, 1.08, .06);
  for (const x of [1.11, 3.53, 4.54]) {
    const z = x > 4 ? 2.65 : 1.94;
    box(metal, x, 1.98, z, .13, .37, .11);
    box(lamps, x, 1.98, z + .061, .078, .28, .012);
  }

  function roofSlab(x, y, z, width, depth, fascia) {
    box(timber, x, y - .065, z, width - .06, .10, depth - .06, roof);
    box(fascia, x, y + .10, z, width, .28, depth, roof);
    box(metal, x, y + .258, z, width + .04, .045, depth + .04, roof);
    box(roofing, x, y + .287, z, width - .19, .024, depth - .19, roof);
  }
  roofSlab(-2.63, 3.19, -.19, 6.55, 7.78, metal);
  roofSlab(3.05, 3.85, -.54, 5.30, 6.99, stone);
  box(stone, .56, 3.49, -.54, .19, .78, 6.42);
  box(stone, 3.03, 3.48, -3.67, 4.83, .76, .24);
  box(stone, 3.02, 3.57, 2.48, 4.82, .48, .25);
  box(metal, -5.52, 1.71, 3.49, .10, 2.97, .10);
  box(metal, .28, 1.71, 3.49, .10, 2.97, .10);
  // Two narrow skylights break up the roof plane.
  for (const x of [-4.2, -2.9]) {
    box(metal, x, 3.53, -1.82, .91, .11, 1.82, roof);
    box(charcoal, x, 3.59, -1.82, .84, .03, 1.73, roof);
  }

  // The roof can be removed to reveal a furnished schematic floor plan.
  box(white, .57, 1.66, -2.0, .17, 2.75, 3.32);
  box(white, .57, 1.66, 1.5, .17, 2.75, 1.62);
  box(white, 2.02, 1.66, -.53, 2.90, 2.75, .18);
  box(white, 4.97, 1.66, -.53, .88, 2.75, .18);
  box(charcoal, -2.58, .75, -3.20, 4.76, .92, .62);
  box(white, -2.58, 1.23, -3.20, 4.8, .05, .67);
  box(timber, -2.71, .76, -1.86, 2.75, .93, .75);
  box(white, -2.71, 1.24, -1.86, 2.79, .06, .81);
  box(linen, -3.65, .31, .67, 2.88, .04, 2.01);
  box(white, -4.53, .61, .64, .80, .52, 2.25);
  box(white, -4.88, .91, .64, .22, .64, 2.25);
  for (const z of [-.36, 1.64]) box(white, -4.52, .83, z, .80, .36, .19);
  round(timber, -3.42, .59, .66, .97, .10, .97);
  round(metal, -3.42, .46, .66, .35, .30, .35);
  round(oak, -1.13, 1.00, .63, 1.17, .09, 1.17);
  round(metal, -1.13, .64, .63, .25, .72, .25);
  for (const [x,z] of [[-1.13,-.20],[-1.13,1.45],[-1.96,.63],[-.30,.63]]) {
    box(charcoal, x, .65, z, .42, .16, .42);
    box(metal, x, .46, z, .25, .34, .25);
  }
  box(timber, 3.18, .58, -2.30, 2.09, .51, 2.27);
  box(white, 3.18, .91, -2.30, 2.03, .18, 2.21);
  box(linen, 3.18, 1.03, -1.99, 2.04, .10, 1.57);
  for (const x of [2.67, 3.69]) box(white, x, 1.08, -3.01, .82, .16, .41);
  for (const x of [1.76, 4.60]) box(oak, x, .56, -3.15, .51, .54, .45);
  box(oak, 4.88, .64, .91, .76, .68, 1.91);

  function pine(x, z, height, festive = false) {
    round(shadowWood, x, height * .32, z, .14, height * .64, .14);
    const layers = 6;
    for (let i = 0; i < layers; i++) {
      const width = height * (.36 - i * .045);
      const y = height * (.40 + i * .098);
      add(cone, leaves[(i + 1) % 3], x, y, z, width, height * .28, width, model, i * .48);
      add(cone, snow, x, y + height * .045, z, width * .80, height * .21, width * .80, winterOnly, i * .48);
      if (festive) {
        for (let j = 0; j < 9; j++) {
          const a = j * Math.PI * 2 / 9 + i;
          add(sphere, ornaments[(i + j) % 3], x + Math.cos(a) * width * .45, y - height * .095,
            z + Math.sin(a) * width * .45, .075, .075, .075, winterOnly);
        }
      }
    }
  }
  pine(-6.44, -3.60, 5.83);
  pine(-6.57, -1.67, 3.78);
  pine(6.49, -3.73, 4.91);
  pine(6.68, 3.61, 2.91, true);
  for (const [x,z,w,d] of [[-6.37,2.24,1.38,5.07],[5.10,3.76,2.33,1.51],[-3.95,4.82,3.1,.59],[6.56,-.39,1.12,4.8]]) {
    box(gravel, x, .014, z, w, .054, d);
    for (let i = 0; i < Math.round(w * d * 10); i++) {
      const px = x + (random() - .5) * (w - .20);
      const pz = z + (random() - .5) * (d - .2);
      const size = .17 + random() * .36;
      add(crown, leaves[i % 4], px, .045 + size * .21, pz, size, size * .96, size, model, random() * 4);
      if (i % 3 === 0) add(crown, snow, px, .05 + size * .50, pz, size * .73, size * .39, size * .73, winterOnly);
    }
  }
  for (const x of [-4.43, -3.38]) {
    box(metal, x, .43, 3.22, .71, .27, .79);
    box(linen, x, .60, 3.22, .71, .15, .79);
    box(linen, x, .80, 2.90, .71, .43, .13);
    box(amber, x, .83, 3.01, .38, .26, .14);
  }
  for (const { parent, shape, finish, matrices } of batches.values()) {
    const mesh = new THREE.InstancedMesh(shape, finish, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.castShadow = finish !== glass && !finish.isMeshBasicMaterial;
    mesh.receiveShadow = !finish.isMeshBasicMaterial;
    parent.add(mesh);
  }
  function season(winter) {
    winterOnly.visible = winter;
    grass.color.set(winter ? '#f9fcff' : '#a7b78b');
    grass.map = winter ? textures.stone : textures.grass;
    roofing.color.set(winter ? '#ffffff' : '#acafa9');
    roofing.map = winter ? textures.stone : textures.gravel;
    glass.map = winter ? nightGlass : dayGlass;
    glass.opacity = winter ? .93 : .78;
    lamps.color.set(winter ? '#ffbb53' : '#ffe1a3');
  }
  return { model, roof, season };
}

