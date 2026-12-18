const $ = selector => document.querySelector(selector);
const pick = $('#pick'),
	error = $('#error');
let tab, current;
function fail(e) {
	error.textContent = e.message;
}
async function render() {
	const rules = await chrome.storage.local.get(null);
	const pages = Object.keys(rules).sort();
	const others = pages.filter(page => page !== current);
	const url = current && new URL(current);
	$('#count').textContent = others.length;
	$('details').hidden = !others.length;
	$('#page').textContent = url?.host || 'Open a web page';
	$('#path').textContent = url?.pathname || '';
	$('#description').textContent = !url
		? 'Visit a website to choose a field for automatic focus.'
		: rules[current]
			? ''
			: 'Choose a field to focus automatically each time you open this page.';
	pick.disabled = !current;
	$('#pick span').textContent = rules[current] ? 'Pick a different field' : 'Pick a field';
	pick.onclick = async () => {
		try {
			const started = await chrome.tabs.sendMessage(
				tab.id,
				{
					action: 'pick',
					page: current,
					delay: rules[current]?.delay ?? defaultDelay,
				},
				{ frameId: 0 }
			);
			if (started) window.close();
			else throw Error();
		} catch {
			error.textContent =
				'Reload the page and try again. Chrome blocks extensions on some pages.';
		}
	};
	const list = $('#rules');
	list.replaceChildren();
	$('#active').replaceChildren();
	for (const page of pages) {
		const { selector, delay } = rules[page];
		const row = $('template').content.firstElementChild.cloneNode(true);
		const form = row.querySelector('form'),
			actions = row.querySelector('.overview');
		const [field, ms] = form.querySelectorAll('input');
		if (page !== current) row.querySelector('strong').textContent = page;
		const { frame, hosts = [] } = rules[page];
		row.querySelector('small').textContent = [
			delay + ' ms',
			frame && 'Iframe',
			hosts.length ? 'Shadow DOM' : null,
		]
			.filter(Boolean)
			.join(' · ');
		row.querySelector('code').textContent = selector;
		row.querySelector('.edit').onclick = () => {
			field.setCustomValidity('');
			field.value = selector;
			ms.value = delay;
			actions.hidden = true;
			actions.style.display = 'none';
			form.hidden = false;
			field.focus();
		};
		form.querySelector('[type=button]').onclick = () => {
			form.hidden = true;
			actions.hidden = false;
			actions.style.display = '';
			row.querySelector('.edit').focus();
		};
		field.oninput = () => field.setCustomValidity('');
		form.onsubmit = async e => {
			e.preventDefault();
			const value = field.value.trim();
			try {
				document.querySelector(value);
			} catch {
				field.setCustomValidity('Enter a valid CSS selector.');
				field.reportValidity();
				return;
			}
			try {
				await chrome.storage.local.set({
					[page]: { ...rules[page], selector: value, delay: ms.valueAsNumber },
				});
				await render();
			} catch (e) {
				fail(e);
			}
		};
		const remove = row.querySelector('.delete');
		remove.onclick = async () => {
			if (!remove.classList.contains('confirm')) {
				remove.classList.add('confirm');
				remove.setAttribute('aria-label', 'Confirm delete');
				remove.textContent = 'Confirm delete';
				return;
			}
			try {
				await chrome.storage.local.remove(page);
				await render();
			} catch (e) {
				fail(e);
			}
		};
		const icon = remove.firstElementChild;
		remove.onblur = () => {
			remove.replaceChildren(icon);
			remove.classList.remove('confirm');
			remove.setAttribute('aria-label', 'Delete field');
		};
		(page === current ? $('#active') : list).append(row);
	}
}
async function init() {
	[tab] = await chrome.tabs.query({ active: true, currentWindow: true });
	current = tab?.url ? pageKey(tab.url) : null;
	await render();
}
init().catch(fail);
