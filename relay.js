// Keep messages inside the sender's tab. Only the top document coordinates a session.
chrome.runtime.onMessage.addListener((message, sender, reply) => {
	if (!sender.tab) return;
	const broadcast = message.action === 'broadcast' && sender.frameId === 0;
	// For nested frames, only the content script at the requested parent path replies.
	const nested = message.action === 'inspect' && message.parent.length > 0;
	const options = broadcast || nested ? {} : { frameId: 0 };
	chrome.tabs
		.sendMessage(sender.tab.id, broadcast ? message.payload : message, options)
		.then(reply, () => reply(null));
	return true;
});
