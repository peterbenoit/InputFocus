// A child can see its position across origins, but only its parent can read
// the attributes of the embedding element.
function frameIndices() {
	const indices = [];
	for (let child = window; child !== top; child = child.parent) {
		const parent = child.parent;
		let index = 0;
		while (index < parent.length && parent[index] !== child) index++;
		indices.unshift(index);
	}
	return indices;
}

function frameUrl() {
	return page || (location.protocol === 'about:' ? location.pathname : location.protocol);
}

function frameElements(root = document, frames = []) {
	for (const el of root.querySelectorAll('iframe,frame')) {
		if (el.contentWindow) frames.push(el);
	}
	// Only scan shadow trees if the light DOM doesn't account for every child.
	if (frames.length < window.length) {
		for (const el of root.querySelectorAll('*')) {
			const tree = shadow(el);
			if (tree) frameElements(tree, frames);
			if (frames.length === window.length) break;
		}
	}
	return frames;
}

function inspectChild(index, saved) {
	const frames = frameElements();
	const target = frames.find(el => el.contentWindow === window[index]);
	if (!target) return null;
	const matches = (attr, value) => frames.filter(el => el.getAttribute(attr) === value);
	if (saved) {
		for (const attr of ['id', 'name']) {
			if (!saved[attr]) continue;
			const found = matches(attr, saved[attr]);
			if (found.length === 1) return found[0] === target;
		}
		return false;
	}
	const identity = {};
	for (const attr of ['id', 'name']) {
		const value = target.getAttribute(attr);
		if (value?.trim() && matches(attr, value).length === 1) identity[attr] = value;
	}
	return identity;
}

function inspectLevel(indices, level, saved) {
	return chrome.runtime.sendMessage({
		action: 'inspect',
		parent: indices.slice(0, level),
		index: indices[level],
		saved,
	});
}

async function frameAddress() {
	if (main) return null;
	const indices = frameIndices();
	const identities = await Promise.all(indices.map((_, level) => inspectLevel(indices, level)));
	return { indices, identities, url: frameUrl() };
}

async function matchesFrame(frame) {
	if (!frame) return main;
	if (main || frame.url !== frameUrl()) return false;
	const indices = frameIndices();
	if (indices.length !== frame.indices.length) return false;
	for (let level = 0; level < indices.length; level++) {
		const saved = frame.identities?.[level];
		if (saved?.id || saved?.name) {
			if (!(await inspectLevel(indices, level, saved))) return false;
		} else if (indices[level] !== frame.indices[level]) return false;
	}
	return true;
}
