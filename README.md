# <img src="icons/focus-48.png" width="32" alt=""> Input Focus

Pick a field once and Chrome puts the cursor there whenever you open that page. For example, choose the search box on your issue tracker and you can start typing as soon as it loads.

**[Download Input Focus v1.3.0 for Chrome](https://github.com/peterbenoit/InputFocus/releases/download/v1.3.0/InputFocus-v1.3.0.zip)** · [All releases](https://github.com/peterbenoit/InputFocus/releases)

<p>
  <img src="docs/images/field-picker.png" width="58%" alt="The field picker highlights the Search issues box and shows its selector, #issue-search.">
  <img src="docs/images/popup.png" width="39.4%" alt="The Input Focus popup shows the saved #issue-search field, a 200 ms delay, and controls to edit, delete or replace it.">
</p>

## Install in Chrome

1. Download the ZIP above and extract it into a folder you’ll keep, such as `Documents/InputFocus`.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
4. Refresh any pages you already had open. For quick access, pin **Input Focus** from Chrome’s Extensions menu.

To update, extract the new ZIP over the files in the same folder, click **Reload** on the extension at `chrome://extensions`, then refresh your tabs. Keep the folder in place so Chrome can continue loading it.

## Pick a field

Open the extension on the page you want to customize and click **Pick a field**. Hover to highlight a field, then click to save it. You can also use **Tab** and **Enter**. Press **Esc** to cancel.

Reload the page to try it. The default delay is 200 ms. If the field appears late, Input Focus keeps looking for up to eight seconds. Clicking, typing or scrolling with the mouse wheel stops the pending focus attempt.

- **Pick a different field** replaces the current selection.
- **Edit** (pencil) changes the CSS selector or delay from 0 to 10,000 ms. The selector must match exactly one eligible field.
- **Delete** (trash) asks you to confirm before removing a rule.
- **Other saved pages** lets you manage rules without visiting each page.

## Page matching and privacy

Each rule applies to one site and path. For example, `/search?q=one` and `/search?q=two` share a rule. Query strings and fragments are ignored. A trailing slash makes `/search/` a separate path.

Input Focus runs on HTTP and HTTPS pages and their frames to check for saved rules. Chrome stores the page address, selectors, delay and frame identifiers locally. The extension doesn’t record what you type or send your rules to a server.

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
