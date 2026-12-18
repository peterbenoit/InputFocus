function pick() {
	const host = document.createElement('div');
	host.style.cssText =
		'all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important';
	const root = host.attachShadow({ mode: 'closed' });
	root.innerHTML = `<style>
 #box{position:fixed;outline:3px solid #3267ff;border-radius:5px;box-shadow:0 0 0 2px white inset,0 0 0 100vmax #10234b44;background:#3267ff15}
 aside{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:14px;background:#102042;color:white;padding:9px 12px 9px 16px;border-radius:12px;font:500 14px system-ui;box-shadow:0 4px 24px #0004;max-width:85vw;pointer-events:auto}
 span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
 button{font:inherit;background:#e3ebff;color:#143dba;border:0;padding:6px 10px;border-radius:7px;cursor:pointer}
 </style><div id="box" hidden></div><aside><span role="status"></span><button>Cancel</button></aside>`;
	document.documentElement.append(host);
	const box = root.querySelector('#box'),
		label = root.querySelector('span'),
		bar = root.querySelector('aside');
	if (!main) bar.remove();
	const controller = new AbortController();
	const options = { capture: true, signal: controller.signal };
	const close = () => {
		controller.abort();
		host.remove();
	};
	const cancel = () => coordinate({ action: 'cancel' });
	bar.querySelector('button').onclick = cancel;
	const hint = 'Click a field · Esc to cancel';
	label.textContent = hint;
	function highlight(field) {
		box.hidden = !eligible(field);
		label.textContent = box.hidden ? hint : selectorFor(field);
		if (box.hidden) return;
		const rect = field.getBoundingClientRect();
		for (const key of ['left', 'top', 'width', 'height']) box.style[key] = rect[key] + 'px';
		bar.style.bottom = rect.bottom > innerHeight - 100 ? 'auto' : '18px';
		bar.style.top = rect.bottom > innerHeight - 100 ? '18px' : 'auto';
	}
	let saving = false;
	async function save(field) {
		if (saving || !eligible(field)) return;
		saving = true;
		try {
			const rule = { ...describeField(field), frame: await frameAddress() };
			if (resolveField(rule) !== field || !(await coordinate({ action: 'save', rule })))
				throw Error();
			field.focus();
		} catch {
			saving = false;
			label.textContent = 'Could not save. Reload and try again.';
		}
	}
	window.addEventListener(
		'pointermove',
		e => {
			if (e.target !== host) highlight(fieldAt(e.clientX, e.clientY));
		},
		options
	);
	window.addEventListener('scroll', () => highlight(null), options);
	window.addEventListener(
		'pointerout',
		e => {
			if (!e.relatedTarget) highlight(null);
		},
		options
	);
	for (const type of ['pointerdown', 'mousedown', 'mouseup', 'pointerup', 'click']) {
		window.addEventListener(
			type,
			e => {
				if (!e.isTrusted || e.target === host) return;
				e.stopImmediatePropagation();
				e.preventDefault();
				if (type === 'click') save(fieldAt(e.clientX, e.clientY));
			},
			options
		);
	}
	window.addEventListener('focusin', () => highlight(activeField()), options);
	window.addEventListener(
		'keydown',
		e => {
			if (!e.isTrusted || e.key === 'Tab' || (e.target === host && e.key !== 'Escape'))
				return;
			e.stopImmediatePropagation();
			e.preventDefault();
			if (e.key === 'Escape') cancel();
			if (e.key === 'Enter') save(activeField());
		},
		options
	);
	window.addEventListener('pagehide', close, options);
	return close;
}
