import * as THREE from './three.module.min.js';
import { createModel } from './model.js';

const frame = document.querySelector('[data-house]');
if (frame) {
  const canvas = document.createElement('canvas');
  const options = { alpha: true, antialias: true, powerPreference: 'low-power' };
  const context = canvas.getContext('webgl2', options) || canvas.getContext('webgl', options);
  if (context) {
    try {
      mount(frame, canvas, context, options);
    } catch (error) {
      frame.classList.remove('house-ready');
      console.warn('3D-просмотр недоступен.', error);
    }
  }
}

function mount(frame, canvas, context, options) {
  const renderer = new THREE.WebGLRenderer({ canvas, context, ...options });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 100);
  const { model, roof, season } = createModel();
  const sky = new THREE.HemisphereLight('#e9f3ff', '#f4dbc0', 1.8);
  const sun = new THREE.DirectionalLight('#fff0d5', 2.8);
  sun.position.set(9, 14, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: .1, far: 45 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = .018;
  sun.shadow.bias = -.0001;
  scene.add(model, sky, sun);

  canvas.className = 'house-canvas';
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'group');
  canvas.setAttribute('aria-label', 'Трёхмерный дом. Поворачивайте мышью, пальцем или стрелками. Плюс и минус меняют масштаб. Клавиша Home возвращает исходный вид.');
  const controls = document.createElement('div');
  controls.className = 'house-tools';
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', 'Управление моделью дома');
  const hint = document.createElement('span');
  hint.className = 'house-screen-reader';
  hint.setAttribute('role', 'status');
  controls.append(hint);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const initial = { angle: .52, elevation: .37, zoom: 1, opening: 0 };
  const view = reduced.matches ? { ...initial } : { angle: .12, elevation: .48, zoom: .94, opening: .65 };
  const target = { ...initial };
  let previousFrame = 0;
  let pending = 0;
  let dragging = null;
  let width = 0;
  let height = 0;
  let contextLost = false;
  let validFrame = false;
  const clamp = THREE.MathUtils.clamp;

  // Fit the site in screen space, including the trees, at every viewing angle.
  const bounds = [[-6.44, 5.83, -3.60], [6.49, 4.91, -3.73], [6.68, 2.91, 3.61]];
  for (const x of [-7.6, 7.6]) for (const z of [-5.45, 5.45]) bounds.push([x, -.46, z], [x, 0, z]);
  for (const x of [-5.9, 5.7]) for (const z of [-4.04, 3.7]) bounds.push([x, 4.15, z]);

  function positionCamera() {
    const s = Math.sin(view.angle);
    const c = Math.cos(view.angle);
    const u = Math.sin(view.elevation);
    const v = Math.cos(view.elevation);
    camera.position.set(32 * s * v, 32 * u, 32 * c * v);
    camera.lookAt(0, 0, 0);
    const horizontal = bounds.map(([x, , z]) => c * x - s * z);
    const vertical = bounds.map(([x, y, z]) => y * v - u * (s * x + c * z));
    const minX = Math.min(...horizontal), maxX = Math.max(...horizontal);
    const minY = Math.min(...vertical), maxY = Math.max(...vertical);
    const aspect = width / height;
    const size = Math.max(maxX - minX, (maxY - minY) * aspect) * 1.055 / view.zoom;
    const middleX = (minX + maxX) / 2, middleY = (minY + maxY) / 2;
    camera.left = middleX - size / 2;
    camera.right = middleX + size / 2;
    camera.bottom = middleY - size / (2 * aspect);
    camera.top = middleY + size / (2 * aspect);
    camera.updateProjectionMatrix();
  }

  function requestFrame() {
    if (!pending && !contextLost) pending = requestAnimationFrame(render);
  }

  function render(now) {
    pending = 0;
    if (!width || !height || contextLost) return;
    const elapsed = Math.min(48, now - previousFrame);
    previousFrame = now;
    const blend = reduced.matches || dragging ? 1 : 1 - Math.exp(-elapsed / 78);
    let moving = false;
    for (const key of Object.keys(view)) {
      view[key] += (target[key] - view[key]) * blend;
      if (Math.abs(target[key] - view[key]) > .001) moving = true;
      else view[key] = target[key];
    }
    const roofHeight = 1.55 * view.opening;
    if (roof.position.y !== roofHeight) {
      roof.position.y = roofHeight;
      roof.visible = view.opening < .97;
      renderer.shadowMap.needsUpdate = true;
    }
    positionCamera();
    renderer.render(scene, camera);
    if (!validFrame && !context.isContextLost() && renderer.info.render.calls > 0) {
      validFrame = true;
      frame.classList.add('house-ready');
    }
    if (moving) requestFrame();
  }

  function resize() {
    width = frame.clientWidth;
    height = Math.max(1, frame.clientHeight - 62);
    if (!width || !frame.clientHeight) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.8));
    renderer.setSize(width, height, false);
    requestFrame();
  }

  function setSeason() {
    const winter = document.documentElement.dataset.theme === 'newyear';
    season(winter);
    sky.color.set(winter ? '#adcafe' : '#e9f3ff');
    sky.groundColor.set(winter ? '#8ca2ce' : '#f4dbc0');
    sky.intensity = winter ? 1.52 : 1.8;
    sun.color.set(winter ? '#dbe9ff' : '#fff0d5');
    sun.intensity = winter ? 1.96 : 2.8;
    renderer.shadowMap.needsUpdate = true;
    requestFrame();
  }

  function updateZoom(delta) {
    target.zoom = clamp(target.zoom + delta, .78, 1.85);
    hint.textContent = 'Масштаб ' + Math.round(target.zoom * 100) + ' процентов';
    requestFrame();
  }
  function rotate(delta) {
    target.angle += delta;
    requestFrame();
  }
  function setRoof(visible) {
    target.opening = visible ? 0 : 1;
    roofButton.setAttribute('aria-pressed', String(!visible));
    roofButton.textContent = visible ? 'Снять крышу' : 'Вернуть крышу';
    roofButton.title = roofButton.textContent;
    target.elevation = visible ? initial.elevation : 1.02;
    renderer.shadowMap.needsUpdate = true;
    requestFrame();
  }
  function reset() {
    setRoof(true);
    target.angle = view.angle + Math.atan2(Math.sin(initial.angle - view.angle), Math.cos(initial.angle - view.angle));
    target.zoom = initial.zoom;
    hint.textContent = 'Исходный вид';
  }
  function button(text, label, action) {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = text;
    element.title = label;
    if (text !== label) element.setAttribute('aria-label', label);
    element.addEventListener('click', action);
    controls.append(element);
    return element;
  }
  button('←', 'Повернуть влево', () => rotate(-Math.PI / 6));
  button('→', 'Повернуть вправо', () => rotate(Math.PI / 6));
  button('−', 'Отдалить', () => updateZoom(-.18));
  button('+', 'Приблизить', () => updateZoom(.18));
  button('↺', 'Исходный вид', reset);
  const roofButton = button('Снять крышу', 'Снять крышу', () => setRoof(target.opening === 1));
  roofButton.className = 'house-roof';
  roofButton.setAttribute('aria-pressed', 'false');

  canvas.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    switch (event.key) {
      case 'ArrowLeft': rotate(-.24); break;
      case 'ArrowRight': rotate(.24); break;
      case 'ArrowUp': target.elevation = clamp(target.elevation + .09, .11, 1.37); break;
      case 'ArrowDown': target.elevation = clamp(target.elevation - .09, .11, 1.37); break;
      case '+': case '=': updateZoom(.18); break;
      case '-': updateZoom(-.18); break;
      case 'Home': reset(); break;
      default: return;
    }
    event.preventDefault();
    requestFrame();
  });

  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    dragging = { id: event.pointerId, x: event.clientX, y: event.clientY, angle: view.angle, elevation: view.elevation };
    canvas.classList.add('is-dragging');
  });
  canvas.addEventListener('pointermove', event => {
    if (dragging?.id !== event.pointerId) return;
    target.angle = dragging.angle - (event.clientX - dragging.x) * Math.PI * 1.6 / width;
    if (event.pointerType !== 'touch') {
      target.elevation = clamp(dragging.elevation + (event.clientY - dragging.y) * 2 / height, .11, 1.37);
    }
    requestFrame();
  });
  canvas.addEventListener('lostpointercapture', () => {
    dragging = null;
    canvas.classList.remove('is-dragging');
  });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    contextLost = true;
    validFrame = false;
    frame.classList.remove('house-ready');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    renderer.shadowMap.needsUpdate = true;
    requestFrame();
  });

  frame.append(canvas, controls);
  new ResizeObserver(resize).observe(frame);
  new MutationObserver(setSeason).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  setSeason();
  resize();
}

