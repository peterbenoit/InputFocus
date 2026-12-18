function pageKey(url) {
	const { origin, pathname, protocol } = new URL(url);
	return ['https:', 'http:'].includes(protocol) ? origin + pathname : null;
}
const defaultDelay = 200;
