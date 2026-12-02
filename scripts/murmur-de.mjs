#!/usr/bin/env node
// Builds Murmur's entry in the Titan catalog from Umbrel's: the same app with a German interface.
//   plan <upstream version>                    Whether a German image must be built, and its tag
//   coverage <murmur checkout> [report.md]     Which of Murmur's texts have no German translation yet
//   catalog <official dir> <image@digest> <upstream version>   Write murmur/ for that image
import {createHash} from 'node:crypto'
import {cpSync, existsSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const layer = join(root, 'murmur-de')
const YAML = createRequire(join(layer, 'package.json'))('yaml')
const statePath = join(layer, 'state.json')
const readState = () => (existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : {})
const gallery = 'https://getumbrel.github.io/umbrel-apps-gallery/murmur'

// Changes to the German layer make a new app version, like a new Murmur release does
function translationHash() {
	const hash = createHash('sha256')
	for (const file of ['translate.ts', 'de.json', 'inject.mjs']) hash.update(readFileSync(join(layer, file)))
	return hash.digest('hex').slice(0, 12)
}

function next(upstream) {
	const state = readState()
	const translation = translationHash()
	if (state.upstream === upstream && state.translation === translation) return {changed: false, ...state}
	const revision = state.upstream === upstream ? state.revision + 1 : 1
	return {changed: true, upstream, translation, revision, version: `${upstream}-de.${revision}`}
}

const [command, ...args] = process.argv.slice(2)
if (command === 'plan') {
	const plan = next(args[0])
	const output = [`build=${plan.changed}`, `version=${plan.version ?? ''}`, `tag=${plan.version ?? ''}`]
	console.log(output.join('\n'))
} else if (command === 'coverage') {
	const [checkout, report] = args
	const texts = Object.keys(JSON.parse(execFileSync('node', [join(layer, 'extract.mjs'), checkout], {encoding: 'utf8', maxBuffer: 64e6})))
	const {exact, patterns} = JSON.parse(readFileSync(join(layer, 'de.json'), 'utf8'))
	const known = new Set([...Object.keys(exact), ...patterns.map(([english]) => english)])
	const ignored = new Set(JSON.parse(readFileSync(join(layer, 'untranslated.json'), 'utf8')))
	const missing = texts.filter((text) => !known.has(text) && !ignored.has(text))
	const lines = [
		`## Murmur auf Deutsch`,
		``,
		`${texts.length - missing.length} von ${texts.length} Texten sind übersetzt oder bewusst englisch.`,
		...(missing.length ? [``, `Noch ohne Übersetzung (${missing.length}):`, ``, ...missing.map((text) => `- ${JSON.stringify(text)}`)] : []),
	]
	if (report) writeFileSync(report, lines.join('\n') + '\n')
	console.log(lines.slice(0, 3).join('\n'))
	writeFileSync(join(layer, 'missing.json'), JSON.stringify(missing, null, 1) + '\n')
} else if (command === 'catalog') {
	const [official, image, upstream] = args
	if (!/^ghcr\.io\/ra5on\/murmur-de:[\w.-]+@sha256:[0-9a-f]{64}$/.test(image)) throw new Error(`Unexpected image ${image}`)
	const plan = next(upstream)
	if (!plan.changed) throw new Error('Nothing to update')
	const manifest = YAML.parse(readFileSync(join(official, 'umbrel-app.yml'), 'utf8'))
	if (manifest.id !== 'murmur' || String(manifest.version) !== upstream) throw new Error('Unexpected official manifest')
	const german = YAML.parse(readFileSync(join(layer, 'app-de.yml'), 'utf8'))
	Object.assign(manifest, {
		version: plan.version,
		tagline: german.tagline,
		description: german.description,
		releaseNotes: german.releaseNotes.replaceAll('{version}', upstream),
		icon: `${gallery}/icon.svg`,
		gallery: manifest.gallery.map((file) => (/^https?:\/\//.test(file) ? file : `${gallery}/${file}`)),
	})
	const compose = readFileSync(join(official, 'docker-compose.yml'), 'utf8')
	const replaced = compose.replace(/^(\s*image:\s*)ghcr\.io\/getumbrel\/murmur:\S+$/m, `$1${image}`)
	if (replaced === compose) throw new Error('The official compose file has no Murmur image to replace')
	const target = join(root, 'murmur')
	rmSync(target, {recursive: true, force: true})
	cpSync(official, target, {recursive: true})
	writeFileSync(join(target, 'umbrel-app.yml'), YAML.stringify(manifest, {lineWidth: 0}))
	writeFileSync(join(target, 'docker-compose.yml'), replaced)
	const {changed: _, ...state} = plan
	writeFileSync(statePath, JSON.stringify({...state, image}, null, 2) + '\n')
	console.log(`Murmur ${plan.version} in the catalog`)
} else {
	throw new Error('Usage: murmur-de.mjs plan|coverage|catalog …')
}
