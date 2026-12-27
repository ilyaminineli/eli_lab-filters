const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

class FakeCanvas {
  constructor() { this._width = 0; this._height = 0; this.data = new Uint8ClampedArray(0); this.context = new FakeContext(this); }
  get width() { return this._width; }
  set width(value) { this._width = Math.max(0, value | 0); this.reset(); }
  get height() { return this._height; }
  set height(value) { this._height = Math.max(0, value | 0); this.reset(); }
  reset() { this.data = new Uint8ClampedArray(this._width * this._height * 4); }
  getContext() { return this.context; }
  toDataURL() { return "data:image/png;base64,test"; }
}
class FakeContext {
  constructor(canvas) { this.canvas = canvas; this.globalAlpha = 1; this.globalCompositeOperation = "source-over"; this.filter = "none"; }
  setTransform() {}
  save() {}
  restore() {}
  clearRect() { this.canvas.data.fill(0); }
  createImageData(width, height) { return { width, height, data: new Uint8ClampedArray(width * height * 4) }; }
  getImageData() { return { width: this.canvas.width, height: this.canvas.height, data: this.canvas.data.slice() }; }
  putImageData(image) { this.canvas.data.set(image.data); }
  drawImage(source, dx = 0, dy = 0, dw = source.width, dh = source.height) {
    if (!source || !source.data) return;
    for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) {
      const sx = Math.min(source.width - 1, Math.floor(x * source.width / dw));
      const sy = Math.min(source.height - 1, Math.floor(y * source.height / dh));
      const tx = dx + x, ty = dy + y;
      if (tx < 0 || ty < 0 || tx >= this.canvas.width || ty >= this.canvas.height) continue;
      const from = (sy * source.width + sx) * 4, to = (ty * this.canvas.width + tx) * 4;
      this.canvas.data.set(source.data.subarray(from, from + 4), to);
    }
  }
}
function loadRuntime() {
  const sandbox = { document: { createElement: () => new FakeCanvas() }, console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  const files = [
    "src/utils.js", "src/profiles.js", "src/material-profiles.js",
    "src/material-fields.js", "src/material-processes.js", "src/looks.js",
    "src/effects.js", "src/engine.js",
  ];
  for (const file of files) vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), sandbox, { filename: file });
  return sandbox;
}
function makeFixture(width = 96, height = 64) {
  const canvas = new FakeCanvas(); canvas.width = width; canvas.height = height;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4, tone = x < width / 3 ? .12 : x < width * 2 / 3 ? .48 : .9;
    canvas.data[i] = Math.round(Math.min(1, tone + .04 * Math.sin(y * .4)) * 255);
    canvas.data[i + 1] = Math.round(Math.min(1, tone * .88 + .06) * 255);
    canvas.data[i + 2] = Math.round(Math.min(1, tone * .72 + .12) * 255);
    canvas.data[i + 3] = (x + y) % 7 === 0 ? 180 : 255;
  }
  return canvas;
}
function materialNodes(look, seed = 314) {
  return look.chain.map(([type, parameters], index) => ({
    id: look.id + "-" + index, type, params: parameters, enabled: true, seed: seed + index * 13,
  }));
}
function renderLook(runtime, source, look, seed = 314) {
  const engine = new runtime.ELIFiltersEngine.RenderEngine();
  engine.setSource(source); engine.seed = seed;
  const output = engine.render(materialNodes(look, seed));
  return { engine, output };
}
test("all six photographic and print recipes validate and render finite, non-crushed output", () => {
  const runtime = loadRuntime(), source = makeFixture(), original = source.data.slice();
  const looks = runtime.ELIFiltersCatalog.LOOKS.filter(look => look.chain.some(([type]) => runtime.ELIFiltersCatalog.EFFECTS[type].domain === "material"));
  assert.equal(looks.length, 6);
  for (const look of looks) {
    const validation = runtime.ELIFiltersMaterialProcesses.validateMaterialGraph(materialNodes(look));
    assert.equal(validation.valid, true, look.name + ": " + JSON.stringify(validation.errors));
    const { engine, output } = renderLook(runtime, source, look);
    let invalid = 0, min = 255, max = 0;
    for (let i = 0; i < output.data.length; i += 4) for (let channel = 0; channel < 3; channel++) {
      const value = output.data[i + channel];
      if (!Number.isFinite(value)) invalid++;
      min = Math.min(min, value); max = Math.max(max, value);
    }
    assert.equal(invalid, 0, look.name + " emitted non-finite pixels");
    assert.ok(max - min > 35, look.name + " has collapsed tonal range");
    assert.ok(engine.lastMaterialDiagnostics.length >= 4, look.name + " omitted intermediate diagnostics");
    assert.ok(engine.lastMaterialDiagnostics.every(entry => entry.valid), look.name + " has an invalid material field");
  }
  assert.deepEqual(source.data, original, "the source image must remain unchanged");
});
test("material recipe rendering is deterministic for fixed node seeds", () => {
  const runtime = loadRuntime(), source = makeFixture(), look = runtime.ELIFiltersCatalog.LOOKS.find(x => x.id === "xerox-dirty-paper");
  const first = renderLook(runtime, source, look, 91).output.data;
  const second = renderLook(runtime, source, look, 91).output.data;
  assert.deepEqual(first, second);
});
test("film development creates greater negative density for brighter exposure", () => {
  const runtime = loadRuntime(), source = new FakeCanvas(); source.width = 2; source.height = 1;
  source.data.set([24, 24, 24, 255, 240, 240, 240, 255]);
  const processes = runtime.ELIFiltersMaterialProcesses, state = processes.createStateFromCanvas(source);
  processes.applyMaterialProcess(state, { id: "dev", type: "film-develop", params: { filmProfile: 0 }, seed: 7 });
  const density = state.fields.get(state.currentField).data;
  for (let channel = 0; channel < 3; channel++) assert.ok(density[4 + channel] > density[channel]);
  processes.applyMaterialProcess(state, { id: "print", type: "silver-gelatin-print", params: { paperProfile: 1 }, seed: 8 });
  const reflectance = state.fields.get(state.currentField).data;
  for (let channel = 0; channel < 3; channel++) assert.ok(reflectance[4 + channel] > reflectance[channel], "bright scene areas must print lighter");
});
test("xerox generations accumulate deterministic copy degradation", () => {
  const runtime = loadRuntime(), source = makeFixture(72, 48), processes = runtime.ELIFiltersMaterialProcesses;
  const run = generations => processes.evaluateMaterialGraph(source, [
    { id: "paper", type: "digital-to-paper", params: { paperProfile: 4, gamma: 1.04, inkDensity: .96 } },
    { id: "copy", type: "xerox-generation", params: { machineProfile: 1, paperProfile: 4, generations } },
    { id: "scan", type: "scanner-capture", params: { sensorNoise: 0 }, seed: 3 },
  ], 77).canvas.data;
  const one = run(1), three = run(3);
  let difference = 0;
  for (let i = 0; i < one.length; i++) difference += Math.abs(one[i] - three[i]);
  assert.ok(difference > 1000, "three generations should differ from one generation");
});
test("material fields preserve alpha through film, paper and scanner transfer", () => {
  const runtime = loadRuntime(), source = makeFixture(48, 32), look = runtime.ELIFiltersCatalog.LOOKS.find(x => x.id === "analog-portrait");
  const output = renderLook(runtime, source, look).output;
  for (let i = 3; i < output.data.length; i += 4) assert.equal(output.data[i], source.data[i]);
});
test("typed graph validation rejects an incompatible paper process order", () => {
  const runtime = loadRuntime(), validate = runtime.ELIFiltersMaterialProcesses.validateMaterialGraph;
  const result = validate([{ type: "silver-gelatin-print", params: {} }]);
  assert.equal(result.valid, false);
  assert.match(result.errors[0].message, /Expected negative-density/);
});
test("microscope reports a non-finite field at the process that produced it", () => {
  const runtime = loadRuntime(), source = makeFixture(16, 12), processes = runtime.ELIFiltersMaterialProcesses;
  const state = processes.createStateFromCanvas(source);
  state.fields.get(state.currentField).data[0] = NaN;
  assert.throws(() => processes.applyMaterialProcess(state, { id: "bad-halation", type: "optical-halation", params: {}, seed: 2 }), /non-finite values/);
  assert.equal(state.diagnostics.at(-1).valid, false);
});
