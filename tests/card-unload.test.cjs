const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

// unload_cards_while_screensaver: chosen cards leave the page while the screensaver runs and
// go back exactly where they were. Exercises the card-unload block from the source file with
// a minimal fake DOM (nodes with children, shadow roots, comments and replaceWith).
const source = fs.readFileSync(
  path.join(__dirname, "../wallpanel-src.js"),
  "utf8",
);
const start = source.indexOf("// card-unload:begin");
const end = source.indexOf("// card-unload:end", start);
assert.ok(start >= 0 && end > start, "card-unload block must be present");

class FakeNode {
  constructor(localName, props = {}) {
    this.localName = localName;
    this.childNodes = [];
    this.parentNode = null;
    Object.assign(this, props);
  }
  get children() {
    return this.childNodes.filter((n) => n.localName !== "#comment");
  }
  get isConnected() {
    let node = this;
    while (node.parentNode || node.host) node = node.parentNode || node.host;
    return node.localName === "#document";
  }
  appendChild(child) {
    child.parentNode = this;
    this.childNodes.push(child);
    return child;
  }
  attachShadow() {
    this.shadowRoot = new FakeNode("#shadow-root", { host: this });
    return this.shadowRoot;
  }
  replaceWith(other) {
    const parent = this.parentNode;
    const i = parent.childNodes.indexOf(this);
    parent.childNodes[i] = other;
    other.parentNode = parent;
    this.parentNode = null;
  }
  remove() {
    if (!this.parentNode) return;
    const parent = this.parentNode;
    parent.childNodes.splice(parent.childNodes.indexOf(this), 1);
    this.parentNode = null;
  }
}

const fakeDocument = { createComment: () => new FakeNode("#comment") };
const cardUnload = new Function(
  "document",
  `${source.slice(start, end)}; return { normalizeUnloadCardTypes, findCardsToUnload, unloadCards, reloadCards };`,
)(fakeDocument);

// hui-root (shadow) > section (shadow) > hui-card x3, one inside a stack card's shadow root.
function buildDashboard() {
  const doc = new FakeNode("#document");
  const huiRoot = doc.appendChild(new FakeNode("hui-root"));
  const section = huiRoot
    .attachShadow()
    .appendChild(new FakeNode("hui-grid-section"));
  const grid = section.attachShadow();
  const camera = grid.appendChild(
    new FakeNode("hui-card", {
      config: { type: "custom:advanced-camera-card" },
    }),
  );
  const tile = grid.appendChild(
    new FakeNode("hui-card", { config: { type: "tile" } }),
  );
  const stack = grid.appendChild(
    new FakeNode("hui-card", { config: { type: "vertical-stack" } }),
  );
  const nestedCamera = stack
    .attachShadow()
    .appendChild(
      new FakeNode("hui-card", {
        config: { type: "Custom:Advanced-Camera-Card" },
      }),
    );
  return { huiRoot, grid, camera, tile, stack, nestedCamera };
}

test("card types are trimmed, lower-cased and junk is dropped", () => {
  const types = cardUnload.normalizeUnloadCardTypes([
    " Custom:Advanced-Camera-Card ",
    "",
    3,
    null,
  ]);
  assert.deepEqual([...types], ["custom:advanced-camera-card"]);
  assert.equal(cardUnload.normalizeUnloadCardTypes(undefined).size, 0);
  assert.equal(cardUnload.normalizeUnloadCardTypes("picture-entity").size, 1);
});

test("finds matching cards through shadow roots, nested ones too", () => {
  const d = buildDashboard();
  const types = cardUnload.normalizeUnloadCardTypes([
    "custom:advanced-camera-card",
  ]);
  assert.deepEqual(cardUnload.findCardsToUnload(d.huiRoot, types), [
    d.camera,
    d.nestedCamera,
  ]);
  assert.deepEqual(cardUnload.findCardsToUnload(d.huiRoot, new Set()), []);
  assert.deepEqual(cardUnload.findCardsToUnload(null, types), []);
});

test("unload takes cards out and reload puts them back in the same place", () => {
  const d = buildDashboard();
  const types = cardUnload.normalizeUnloadCardTypes([
    "custom:advanced-camera-card",
  ]);
  const unloaded = cardUnload.unloadCards(
    cardUnload.findCardsToUnload(d.huiRoot, types),
  );
  assert.equal(unloaded.length, 2);
  assert.equal(d.camera.isConnected, false);
  assert.equal(d.nestedCamera.isConnected, false);
  assert.equal(d.tile.isConnected, true);
  assert.deepEqual(
    cardUnload.findCardsToUnload(d.huiRoot, types),
    [],
    "nothing left to unload",
  );

  assert.equal(cardUnload.reloadCards(unloaded), 2);
  assert.equal(d.grid.childNodes[0], d.camera, "camera back in its own slot");
  assert.equal(d.camera.isConnected, true);
  assert.equal(d.nestedCamera.isConnected, true);
  assert.equal(
    d.grid.childNodes.filter((n) => n.localName === "#comment").length,
    0,
    "no placeholders left",
  );
});

test("a placeholder that left the page is dropped, not restored", () => {
  const d = buildDashboard();
  const types = cardUnload.normalizeUnloadCardTypes([
    "custom:advanced-camera-card",
  ]);
  const unloaded = cardUnload.unloadCards([d.camera]);
  // Home Assistant rebuilt the section meanwhile: the old grid is gone.
  d.grid.host.remove();
  assert.equal(cardUnload.reloadCards(unloaded), 0);
  assert.equal(d.camera.isConnected, false);
  assert.deepEqual(cardUnload.findCardsToUnload(d.huiRoot, types), []);
});
