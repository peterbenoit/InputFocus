import puppeteer from 'puppeteer-core';
import { createServer } from 'node:http';
import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';

let order = 'original';
const server = createServer((req, res) => {
	res.setHeader('Content-Type', 'text/html');
	const port = server.address().port;
	const frame =
		'<iframe width="300" height="100" src="http://localhost:' + port + '/frame"></iframe>';
	if (req.url === '/nested') {
		const outer =
			'<iframe name="container" width="680" height="170" src="http://localhost:' +
			port +
			'/wrapper"></iframe>';
		const spacer = '<iframe width="20" height="20" src="about:blank"></iframe>';
		return res.end(order === 'original' ? spacer + outer : outer + spacer);
	}
	const target = frame.replace(
		'<iframe',
		order === 'name' ? '<iframe name="editor"' : '<iframe id="editor-id" name="editor"'
	);
	const other = frame.replace('<iframe', '<iframe id="other"');
	const pair =
		order === 'original'
			? other + target
			: order === 'missing'
				? other + frame
				: target + other;
	res.end(
		req.url === '/frame'
			? `<div id="outer"></div><script>
 const root=document.querySelector('#outer').attachShadow({mode:'open'})
 root.innerHTML='<div id="inner"></div>'
 const inner=root.firstChild.attachShadow({mode:'closed'})
 inner.innerHTML='<input id="query" style="width:200px;height:44px">'
 inner.firstChild.onfocus=()=>document.body.dataset.focused='yes'
 </script>`
			: `<input id="plain"><br>` + pair
	);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await puppeteer.launch({
	pipe: true,
	enableExtensions: true,
	executablePath: process.env.CHROME_PATH,
	args: ['--host-resolver-rules=MAP localhost 127.0.0.1'],
});
try {
	const ext = await browser.installExtension(process.cwd());
	const page = await browser.newPage();
	page.setDefaultTimeout(4000);
	const url = 'http://127.0.0.1:' + server.address().port + '/search';
	await page.goto(url);
	async function popup() {
		await page.bringToFront();
		await ext.triggerAction(page);
		const target = await browser.waitForTarget(t => t.url().endsWith('/popup.html'), {
			timeout: 4000,
		});
		const ui = await target.asPage();
		ui.setDefaultTimeout(4000);
		await ui.waitForSelector('#pick:enabled');
		return ui;
	}
	const ui = await popup();
	assert.equal(await ui.$eval('#page', el => el.textContent), new URL(url).host);
	await ui.screenshot({ path: '/tmp/inputfocus-empty.png' });
	await ui.click('#pick');
	await wait(450);
	const frames = await page.$$('iframe');
	const rect = await frames[1].boundingBox();
	await page.mouse.click(rect.x + 50, rect.y + 25);
	const check = async (index = 1) => {
		const children = await Promise.all((await page.$$('iframe')).map(el => el.contentFrame()));
		await children[index].waitForSelector('body[data-focused]', { timeout: 3000 });
		assert.equal(
			await children[1 - index].evaluate(() => document.body.dataset.focused),
			undefined
		);
	};
	await check();
	await page.reload();
	await check();
	console.log('nested restore passed');
	for (const mode of ['reversed', 'name']) {
		order = mode;
		await page.reload();
		await check(0);
		console.log(mode + ' restore passed');
	}
	order = 'missing';
	await page.reload();
	await wait(600);
	assert.equal(await page.evaluate(() => document.activeElement.tagName), 'BODY');
	console.log('missing identity skipped');
	order = 'original';

	const saved = await popup();
	await saved.waitForSelector('.edit');
	await saved.screenshot({ path: '/tmp/inputfocus-saved.png' });
	assert.match(await saved.evaluate(() => document.body.innerText), /Iframe · Shadow DOM/);
	await saved.click('.edit');
	await saved.focus('input[type=number]');
	await saved.evaluate(() => document.querySelector('input[type=number]').select());
	await saved.keyboard.type('350');
	await saved.click('.save');
	await saved.waitForFunction(() =>
		document.querySelector('small')?.textContent.includes('350 ms')
	);
	await saved.close();
	await page.reload();
	await check();
	console.log('edit preserved nested rule');
	await page.reload();
	await page.click('#plain');
	await wait(600);
	assert.equal(await page.evaluate(() => document.activeElement.id), 'plain');
	console.log('user override passed');
	const replace = await popup();
	await replace.click('#pick');
	await wait(250);
	await page.click('#plain');
	await wait(250);
	await page.reload();
	await page.waitForSelector('#plain:focus');
	console.log('replacement passed');
	await page.goto(url + '-other');
	const list = await popup();
	await list.click('summary');
	await list.click('.delete');
	await list.click('.confirm');
	await list.waitForSelector('article', { hidden: true });
	await list.close();
	await page.goto(url);
	await wait(600);
	assert.equal(await page.evaluate(() => document.activeElement.tagName), 'BODY');
	console.log('delete passed');
	await page.goto(new URL('/nested', url).href);
	const nested = await popup();
	await nested.click('#pick');
	await wait(350);
	const wrapper = async () => (await page.$('[name=container]')).contentFrame();
	const inner = await (await wrapper()).$('#editor-id');
	const bounds = await inner.boundingBox();
	await page.mouse.click(bounds.x + 50, bounds.y + 25);
	await (await inner.contentFrame()).waitForSelector('body[data-focused]', { timeout: 3000 });
	order = 'reversed';
	await page.reload();
	const moved = await (await wrapper()).$('#editor-id');
	await (await moved.contentFrame()).waitForSelector('body[data-focused]', { timeout: 3000 });
	console.log('two reordered levels passed');
	const legacy = await popup();
	const expected = await legacy.evaluate(async key => {
		const rule = (await chrome.storage.local.get(key))[key];
		const expected = structuredClone(rule);
		delete rule.frame.identities;
		await chrome.storage.local.set({ [key]: rule });
		return expected;
	}, page.url());
	await legacy.close();
	order = 'original';
	await page.reload();
	const original = await (await wrapper()).$('#editor-id');
	await (await original.contentFrame()).waitForSelector('body[data-focused]', { timeout: 3000 });
	const upgraded = await popup();
	await upgraded.waitForFunction(
		async key =>
			(await chrome.storage.local.get(key))[key]?.frame.identities?.[1]?.id === 'editor-id',
		{},
		page.url()
	);
	const stored = await upgraded.evaluate(
		async key => (await chrome.storage.local.get(key))[key],
		page.url()
	);
	assert.deepEqual(stored, expected);
	await upgraded.close();
	order = 'reversed';
	await page.reload();
	const afterUpgrade = await (await wrapper()).$('#editor-id');
	await (
		await afterUpgrade.contentFrame()
	).waitForSelector('body[data-focused]', { timeout: 3000 });
	console.log('legacy rule upgraded and restored after both levels reordered');
} finally {
	await browser.close();
	server.close();
}
