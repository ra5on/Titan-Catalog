// Titan's German layer for Murmur. It swaps Murmur's own English interface texts for German ones as
// they appear, and leaves everything people and agents write untouched. Texts it has no translation for
// stay English, so a new Murmur release keeps working before its new texts are translated.
import catalog from './de.json'

type Catalog = {exact: Record<string, string>; patterns: Array<[string, string]>}
const {exact, patterns} = catalog as unknown as Catalog
const words = new Map(Object.entries(exact))
// "{0} is thinking" matches any text in place of {0}, which the German text places with the same marker
const templates = patterns.map(([english, german]) => {
	const parts = english.split(/(\{\d+\})/)
	const order: number[] = []
	const source = parts
		.map((part) => {
			const marker = part.match(/^\{(\d+)\}$/)
			if (!marker) return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
			order.push(Number(marker[1]))
			return '(.+?)'
		})
		.join('')
	return {pattern: new RegExp(`^${source}$`, 's'), order, german}
})

function translateText(text: string) {
	const trimmed = text.trim()
	if (!trimmed || !/[A-Za-z]/.test(trimmed)) return undefined
	const normalized = trimmed.replace(/\s+/g, ' ')
	let german = words.get(normalized)
	if (german === undefined) {
		for (const template of templates) {
			const match = normalized.match(template.pattern)
			if (!match) continue
			german = template.german.replace(/\{(\d+)\}/g, (_, index: string) => {
				const value = match[template.order.indexOf(Number(index)) + 1] ?? ''
				return words.get(value) ?? value
			})
			break
		}
	}
	if (german === undefined || german === normalized) return undefined
	const start = text.indexOf(trimmed)
	return text.slice(0, start) + german + text.slice(start + trimmed.length)
}

// What people and agents write: chat replies, code, and whatever is being typed
const untouched = '.md, pre, code, textarea, input, [contenteditable], [translate="no"], script, style'
const attributes = ['placeholder', 'title', 'aria-label', 'alt']
const done = new WeakMap<Node, string>()

function translateAttributes(element: Element) {
	for (const name of attributes) {
		const value = element.getAttribute(name)
		if (!value) continue
		const german = translateText(value)
		if (german !== undefined) element.setAttribute(name, german)
	}
}

function translateTextNode(node: Node, checked = false) {
	if (!checked && (!node.parentElement || node.parentElement.closest(untouched))) return
	const value = node.nodeValue ?? ''
	if (done.get(node) === value) return
	const german = translateText(value)
	if (german !== undefined) node.nodeValue = german
	done.set(node, node.nodeValue ?? '')
}

function translateNode(node: Node) {
	if (node.nodeType === Node.TEXT_NODE) return translateTextNode(node)
	if (node.nodeType !== Node.ELEMENT_NODE || (node as Element).closest(untouched)) return
	translateAttributes(node as Element)
	const walker = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
		acceptNode: (candidate) =>
			candidate.nodeType === Node.ELEMENT_NODE && (candidate as Element).matches(untouched)
				? NodeFilter.FILTER_REJECT
				: NodeFilter.FILTER_ACCEPT,
	})
	for (let next = walker.nextNode(); next; next = walker.nextNode()) {
		if (next.nodeType === Node.ELEMENT_NODE) translateAttributes(next as Element)
		else translateTextNode(next, true)
	}
}

function translateTitle() {
	const german = translateText(document.title)
	if (german !== undefined) document.title = german
}

document.documentElement.lang = 'de'
const observer = new MutationObserver((records) => {
	for (const record of records) {
		if (record.type === 'characterData') translateNode(record.target)
		else if (record.type === 'attributes') {
			const element = record.target as Element
			if (!element.closest(untouched)) translateAttributes(element)
		} else for (const node of record.addedNodes) translateNode(node)
	}
	translateTitle()
})
const start = () => {
	translateNode(document.body)
	translateTitle()
	observer.observe(document.documentElement, {
		subtree: true,
		childList: true,
		characterData: true,
		attributes: true,
		attributeFilter: attributes,
	})
}
if (document.body) start()
else document.addEventListener('DOMContentLoaded', start, {once: true})

// Murmur's own messages that do not pass through the page, such as confirm() and alert()
for (const name of ['alert', 'confirm', 'prompt'] as const) {
	const original = window[name].bind(window) as (message?: string, ...rest: unknown[]) => unknown
	;(window as unknown as Record<string, unknown>)[name] = (message?: string, ...rest: unknown[]) =>
		original(message === undefined ? message : (translateText(String(message)) ?? message), ...rest)
}
