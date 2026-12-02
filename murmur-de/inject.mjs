// Adds the German layer to every page of a Murmur checkout before it is built: the pages load it
// ahead of Murmur's own code, and declare German as their language. Murmur's source stays as it is.
import {readFileSync, writeFileSync, readdirSync, cpSync, mkdirSync} from 'node:fs'
import {join, dirname} from 'node:path'
import {fileURLToPath} from 'node:url'

const checkout = process.argv[2]
if (!checkout) throw new Error('Usage: inject.mjs <murmur checkout>')
const here = dirname(fileURLToPath(import.meta.url))
mkdirSync(join(checkout, 'src/titan-de'), {recursive: true})
for (const file of ['translate.ts', 'de.json']) cpSync(join(here, file), join(checkout, 'src/titan-de', file))
let pages = 0
for (const page of readdirSync(checkout).filter((name) => name.endsWith('.html'))) {
	const path = join(checkout, page)
	let html = readFileSync(path, 'utf8')
	if (!/<script type="module" src="\/src\//.test(html)) continue
	html = html.replace(/<html lang="[^"]*"/, '<html lang="de"')
	html = html.replace(/(\s*)<script type="module" src="\/src\//, '$1<script type="module" src="/src/titan-de/translate.ts"></script>$1<script type="module" src="/src/')
	writeFileSync(path, html)
	pages++
}
if (pages === 0) throw new Error('No Murmur page found to translate')
console.log(`German layer added to ${pages} pages`)
