const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

// The Ken Burns "simple" zoom must be built from transform alone, so the browser can run it on the
// GPU, and must follow the same path as upstream's zoom (which slid transform-origin from bottom
// left to the centre). Exercises kenBurnsSimpleKeyframes from the source file.
const source = fs.readFileSync(
  path.join(__dirname, "../wallpanel-src.js"),
  "utf8",
);

function extractFunction(name) {
  const start = source.search(new RegExp(`^function ${name}\\(`, "m"));
  assert.ok(start >= 0, `function ${name} must be present`);
  let depth = 0;
  for (let i = source.indexOf("{", start); i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}" && --depth === 0)
      return source.slice(start, i + 1);
  }
  throw new Error(`Unbalanced function ${name}`);
}

const kenBurnsSimpleKeyframes = new Function(
  `${extractFunction("kenBurnsSimpleKeyframes")}; return kenBurnsSimpleKeyframes;`,
)();

// Parse "<pct>% { transform: translate(... * <x>%), ... * -<y>%)) scale(... * <t>)); }" frames.
function parseFrames(css) {
  const frames = [];
  const re =
    /([\d.]+)% \{\s*transform: translate\(calc\(\(var\(--ken-burns-zoom\) - 1\) \* ([\d.]+)%\), calc\(\(var\(--ken-burns-zoom\) - 1\) \* -([\d.]+)%\)\) scale\(calc\(1 \+ \(var\(--ken-burns-zoom\) - 1\) \* ([\d.]+)\)\);\s*\}/g;
  let m;
  while ((m = re.exec(css))) frames.push(m.slice(1).map(Number));
  return frames;
}

test("keyframes never animate transform-origin", () => {
  const css = kenBurnsSimpleKeyframes();
  assert.match(css, /^@keyframes kenBurnsEffect-simple \{/);
  assert.doesNotMatch(css, /transform-origin/);
  assert.doesNotMatch(
    source,
    /transform-origin: bottom left/,
    "upstream keyframe must be gone",
  );
  assert.match(
    source,
    /\$\{kenBurnsSimpleKeyframes\(\)\}/,
    "shadow style must use the node",
  );
});

test("keyframes match zooming about an origin sliding from bottom left to centre", () => {
  const zoom = 1.3;
  const frames = parseFrames(kenBurnsSimpleKeyframes(10));
  assert.equal(frames.length, 11);
  for (const [pct, x, y, t] of frames) {
    assert.ok(Math.abs(pct / 100 - t) < 1e-9);
    const s = 1 + (zoom - 1) * t;
    // Upstream: origin o = (50% * (1 - t), 50% + 50% * t) of the box; scale s about o.
    // Its translate relative to a centre origin is (1 - s) * (o - centre).
    const expectX = (1 - s) * (-50 * (1 - t));
    const expectY = (1 - s) * (50 * (1 - t));
    assert.ok(Math.abs((zoom - 1) * x - expectX) < 1e-3, `x at ${pct}%`);
    assert.ok(Math.abs(-(zoom - 1) * y - expectY) < 1e-3, `y at ${pct}%`);
  }
  assert.deepEqual(frames[0], [0, 0, 0, 0]);
  assert.deepEqual(frames[10], [100, 0, 0, 1]);
});
