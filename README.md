# Input Focus

Open `chrome://extensions`, turn on Developer mode, choose **Load unpacked**, and select this folder. Refresh any tabs that were open during installation. Pin Input Focus from Chrome’s Extensions menu for quick access.

Open the extension on a web page and choose **Pick a field**. Hover to highlight the field and click to save. You can also use Tab and Enter. Escape cancels. Picking again replaces that page’s selection.

Use **Edit** to change the selector or delay (0–10,000 ms). Use **Delete** twice to confirm removal. Reload the page to test changes.

The extension runs on HTTP and HTTPS pages to check for a saved rule. It stores the page origin and path, field selector, delay, and any frame location and shadow host selectors in Chrome’s local extension storage. It doesn’t record typed values or send data anywhere. Query strings and fragments are ignored. Different paths, including trailing slashes, have separate rules.

Focus starts 200 ms after DOMContentLoaded by default. The selector must match exactly one eligible field. The extension retries for up to eight seconds for late fields and stops on pointer down, key press or wheel input.

## Frames and shadow DOM

Pick fields inside iframes and nested open or closed shadow roots the same way as ordinary inputs. The rule belongs to the outer page. Edit changes the selector inside the saved container. Pick again to change the container.

At each level, Input Focus saves the iframe’s unique ID and name when available. It tries the ID first, then the name if the ID is missing or ambiguous. The innermost frame’s URL must still match, ignoring query strings and fragments. If neither saved identifier matches uniquely, focus is skipped.

Older rules automatically learn unique frame IDs and names the next time the saved field receives focus on page load. Missing identifiers are checked again on later successful loads. Frames without a unique identifier still use position. If identical frames swapped places before the first upgrade, the old rule can only identify the field at its saved position. Pick the field again if it focuses the wrong one.

Chrome must allow the extension to run in the frame. Restricted browser pages and in-page route changes without a reload aren't supported.

## Toolbar test

Run from this folder with Node, Puppeteer Core 26 and Chrome for Testing 149 or newer. Set `CHROME_PATH` to the browser executable. The test uses a temporary profile and a local server, installs the unpacked extension, and opens the real popup using `triggerAction(page)`. To keep dependencies outside the extension folder, use a temporary directory.

```sh
test_dir=$(mktemp -d)
npm install --prefix "$test_dir" puppeteer-core@26
cp tests/extension.mjs "$test_dir/"
node "$test_dir/extension.mjs"
```
