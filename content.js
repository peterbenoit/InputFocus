const main = window === top;
const page = pageKey(location.href);
let session, closePicker, timer;
let interrupted = false;

let generation = 0;

function coordinate(message) {
	return main ? handle(message) : chrome.runtime.sendMessage(message);
}

function distribute(payload) {
	session = payload;
	applySession(payload);
	if (window.length) chrome.runtime.sendMessage({ action: 'broadcast', payload });
}

function handle(message) {
	switch (message.action) {
		case 'ready':
			return session;
		case 'pick':
			if (message.page !== pageKey(location.href)) return false;
			distribute({ ...message, action: 'start' });
			return true;
		case 'interrupt':
			interrupted = true;
			if (session?.action === 'restore') distribute({ action: 'stop' });
			return true;
		case 'cancel':
			distribute({ action: 'stop' });
			return true;
		case 'save':
			if (session?.action !== 'start' || session.page !== pageKey(location.href))
				return false;
			return commit(message.rule, session);
		case 'complete':
			if (session?.action !== 'restore') return false;
			const { rule } = session;
			distribute({ action: 'stop' });
			if (rule.frame) return upgradeFrame(rule, message.indices);
			return true;
	}
}

// Learn only from a successful restore. Keep existing identifiers even when
// a site temporarily changes an attribute or reorders a named ancestor.
async function upgradeFrame(rule, indices) {
	const { frame } = rule;
	let changed = false;
	const identities = await Promise.all(
		indices.map(async (index, level) => {
			const saved = frame.identities?.[level] ?? {};
			if (saved.id && saved.name) return saved;
			const found = await inspectLevel(indices, level);
			if (!found || (!saved.id && !saved.name && index !== frame.indices[level]))
				return saved;
			const merged = { ...found, ...saved };
			if (merged.id !== saved.id || merged.name !== saved.name) changed = true;
			return merged;
		})
	);
	if (!changed || pageKey(location.href) !== page) return;
	// Don't undo edits or deletions made while the page was loading.
	const stored = (await chrome.storage.local.get(page))[page];
	if (JSON.stringify(stored) !== JSON.stringify(rule)) return;
	await chrome.storage.local.set({
		[page]: { ...stored, frame: { ...stored.frame, identities } },
	});
}

async function commit(rule, { page, delay }) {
	await chrome.storage.local.set({ [page]: { ...rule, delay } });
	distribute({ action: 'stop' });
	return true;
}

async function applySession(message) {
	const current = ++generation;
	clearTimeout(timer);
	closePicker?.();
	closePicker = null;
	if (message.action === 'start') {
		interrupted = true;
		closePicker = pick();
	}
	if (message.action !== 'restore' || interrupted) return;
	const { rule, due } = message;
	if (!(await matchesFrame(rule.frame)) || generation !== current) return;
	function attempt() {
		if (interrupted || pageKey(location.href) !== page || Date.now() > due + 8000) return;
		const el = resolveField(rule);
		if (eligible(el)) {
			el.focus();
			if (activeField() === el) {
				coordinate({ action: 'complete', indices: frameIndices() });
				return;
			}
		}
		timer = setTimeout(attempt, 150);
	}
	timer = setTimeout(attempt, Math.max(0, due - Date.now()));
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
	if (message.action === 'inspect') {
		if (frameIndices().join('.') === message.parent.join('.'))
			reply(inspectChild(message.index, message.saved));
		return;
	}
	if (['start', 'restore', 'stop'].includes(message.action)) {
		if (!main) applySession(message);
		reply(true);
	} else if (main) {
		Promise.resolve(handle(message)).then(reply, () => reply(false));
		return true;
	}
});

const events = new AbortController();
for (const type of ['pointerdown', 'keydown', 'wheel']) {
	window.addEventListener(
		type,
		e => {
			if (!e.isTrusted) return;
			events.abort();
			interrupted = true;
			if (!closePicker) coordinate({ action: 'interrupt' });
		},
		{ capture: true, passive: true, signal: events.signal }
	);
}
document.addEventListener(
	'DOMContentLoaded',
	async () => {
		if (!main) {
			const state = await coordinate({ action: 'ready' });
			if (state && !closePicker && !interrupted) applySession(state);
			return;
		}
		if (!page) return;
		const rule = (await chrome.storage.local.get(page))[page];
		if (rule && !interrupted && !session) {
			distribute({ action: 'restore', rule, due: Date.now() + rule.delay });
		}
	},
	{ once: true }
);
