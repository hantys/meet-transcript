import { readFileSync } from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';
import { JSDOM } from 'jsdom';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXTENSION_DIR = path.join(__dirname, '..', '..', 'extension');

export function loadExtensionModule(filename, exportName) {
  const filePath = path.join(EXTENSION_DIR, filename);
  const code = readFileSync(filePath, 'utf8');
  const context = {
    globalThis: {},
    window: {},
    Date,
  };
  context.globalThis = context.window;
  vm.runInContext(code, vm.createContext(context), { filename: filePath });
  return context.globalThis[exportName];
}

export function loadCaptionParser(html, url = 'https://meet.google.com/abc-defg-hij') {
  const dom = new JSDOM(html, { url });
  const { window } = dom;
  const code = readFileSync(path.join(EXTENSION_DIR, 'caption-parser.js'), 'utf8');
  const ctx = vm.createContext({
    globalThis: window,
    window,
    document: window.document,
    Element: window.Element,
    HTMLElement: window.HTMLElement,
  });
  vm.runInContext(code, ctx, { filename: path.join(EXTENSION_DIR, 'caption-parser.js') });
  return { parser: window.MeetCaptionParser, window, document: window.document };
}
