const fieldTypes =
	'input:not([type=hidden]),textarea,select,[contenteditable]:not([contenteditable=false])';
function eligible(el) {
	return (
		el?.matches(fieldTypes) &&
		!el.matches(':disabled,[readonly]') &&
		!el.closest('[inert]') &&
		el.checkVisibility({ visibilityProperty: true, opacityProperty: true })
	);
}

function shadow(el) {
	return el.shadowRoot || chrome.dom.openOrClosedShadowRoot(el);
}

function fieldAt(x, y) {
	let el = document.elementFromPoint(x, y);
	const visited = new Set();
	while (el && !visited.has(el)) {
		visited.add(el);
		const field = el.closest(fieldTypes);
		if (field) return field;
		el = shadow(el)?.elementFromPoint(x, y);
	}
}

function activeField() {
	let el = document.activeElement;
	while (el && !el.matches(fieldTypes)) {
		const next = shadow(el)?.activeElement;
		if (!next || next === el) break;
		el = next;
	}
	return el;
}

function unique(root, selector) {
	const matches = root?.querySelectorAll(selector);
	return matches?.length === 1 ? matches[0] : null;
}
function resolveField({ hosts = [], selector }) {
	let root = document;
	for (const part of hosts) {
		const host = unique(root, part);
		if (!host) return;
		root = shadow(host);
	}
	return unique(root, selector);
}
function describeField(el) {
	const selector = selectorFor(el);
	const hosts = [];
	for (let host = el.getRootNode().host; host; host = host.getRootNode().host)
		hosts.unshift(selectorFor(host));
	return { hosts, selector };
}

function selectorFor(field) {
	const root = field.getRootNode();
	let path = '';
	for (let node = field; node; node = node.parentElement) {
		const tag = node.localName;
		const suffix = path ? ' > ' + path : '';
		const choices = [];
		if (node.id) choices.push('#' + CSS.escape(node.id));
		for (const attr of ['data-testid', 'name', 'aria-label', 'placeholder', 'type']) {
			const value = node.getAttribute(attr);
			if (value) choices.push(tag + '[' + attr + '="' + CSS.escape(value) + '"]');
		}
		choices.push(tag);
		for (const choice of choices) {
			const candidate = choice + suffix;
			if (unique(root, candidate) === field) return candidate;
		}
		const siblings = [...node.parentNode.children].filter(el => el.localName === tag);
		path =
			tag +
			(siblings.length > 1 || node.parentNode === root
				? ':nth-of-type(' + (siblings.indexOf(node) + 1) + ')'
				: '') +
			suffix;
	}
	return path.replace(/^[^:]+/, tag => tag + ':not(* *)');
}
