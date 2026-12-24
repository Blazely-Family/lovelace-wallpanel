// Tests that a source change arriving while media is still loading is not lost.
// Scenario: profile_entity switches cameras A -> B -> C faster than one stream loads.
// Expected: the panel ends on C (latest wins) with one extra switch, not stuck on B.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const source = fs.readFileSync(path.join(__dirname, "../wallpanel-src.js"), "utf8");
function method(from, to) {
	const start = source.indexOf(`\t\t${from}(`);
	const end = source.indexOf(`\n\t\t${to}(`, start);
	assert.ok(start >= 0 && end > start, `${from} must be present`);
	return source.slice(start, end);
}

const makePanel = new Function(
	"config",
	"logger",
	"mediaSourceType",
	"mediaLoadRetryDelay",
	"mediaEntityState",
	"mediaUrl",
	`return class {
		${method("async switchActiveMedia", "replayPendingReconfigureSwitch")}
		${method("replayPendingReconfigureSwitch", "_switchActiveMedia")}
	};`
);

function harness() {
	const config = { show_images: true, image_url: "camera-a", crossfade_time: 0 };
	const Base = makePanel(config, { debug() {}, error() {} }, () => "url", 1000, null, undefined);
	const loads = [];
	const shown = [];
	class Panel extends Base {
		constructor() {
			super();
			this.updatingMedia = false;
			this.pendingReconfigureSwitch = false;
			this.screensaverSessionId = 1;
			this.mediaLoadRetryAt = 0;
		}
		screensaverRunning() {
			return true;
		}
		isPlaylistActive() {
			return false;
		}
		getActiveMediaElement() {
			return { mediaUrl: shown.at(-1) || "photo", tagName: "IMG" };
		}
		getInactiveMediaElement() {
			return {};
		}
		updateMedia() {
			// Load whatever source the config names at the moment the load starts; finish on release().
			const url = config.image_url;
			return new Promise((resolve) => loads.push({ url, release: () => resolve({ mediaUrl: url }) }));
		}
		_switchActiveMedia(element) {
			shown.push(element.mediaUrl);
		}
	}
	return { config, panel: new Panel(), loads, shown };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

test("a reconfigure that arrives mid-load is replayed and the newest source wins", async () => {
	const { config, panel, loads, shown } = harness();

	const first = panel.switchActiveMedia("reconfigure");
	await flush();
	assert.equal(loads.length, 1);

	// Two more cameras arrive while camera A is still loading
	config.image_url = "camera-b";
	await panel.switchActiveMedia("reconfigure");
	config.image_url = "camera-c";
	await panel.switchActiveMedia("reconfigure");
	assert.equal(loads.length, 1, "no second load starts while one is in flight");

	loads[0].release();
	await first;
	await flush();
	assert.equal(loads.length, 2, "exactly one replay, not one per queued change");
	assert.equal(loads[1].url, "camera-c");

	loads[1].release();
	await flush();
	assert.deepEqual(shown, ["camera-a", "camera-c"]);
	assert.equal(panel.pendingReconfigureSwitch, false);
});

test("timed switches that arrive mid-load are still dropped", async () => {
	const { panel, loads } = harness();
	const first = panel.switchActiveMedia("reconfigure");
	await flush();
	await panel.switchActiveMedia("timer");
	loads[0].release();
	await first;
	await flush();
	assert.equal(loads.length, 1);
	assert.equal(panel.pendingReconfigureSwitch, false);
});
