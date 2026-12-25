// Run via `make test`, which builds the site into a temp dir and passes it as SITE_OUT.
// Money sent to a wrong address, or as a coin the address can't hold, is gone.
// Every wallet is pinned here on purpose: changing one in hugo.yaml alone turns
// this red.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { startBrowser } from './browser.mjs'

const WALLETS = [
  ['USDT', ['Arbitrum One', 'Polygon PoS', 'BNB Smart Chain (BEP-20)', 'Ethereum (ERC-20)'], '0x81296CE6733C87dfb52Ce051e47Df8ab2114F81c'],
  ['USDT', ['Tron (TRC-20)'], 'TFBpV78rDpVMPtKGpYoamAgfB3mUdKfKTj'],
  ['USDT', ['Solana'], '6UeCA78TQybh924mT1BdC4KbLAvRfPUW4K5kMgzcRVqH'],
  ['BTC', ['Bitcoin'], 'bc1qhcxjrhkdrspmktasq0hplv2hzmvsjwsca9ktzs'],
]
const HOMES = ['/', '/zh-tw/']

let browser
before(async () => { browser = await startBrowser() })
after(() => browser?.stop())

const TAKE_EVERY_ADDRESS = `(async () => {
  const soon = () => new Promise((r) => setTimeout(r, 100))
  const writeText = navigator.clipboard.writeText.bind(navigator.clipboard)
  const rows = []
  for (const row of document.querySelectorAll('details[name="wallet"]')) {
    if (!row.open) row.querySelector('summary').click()
    await soon()
    const button = row.querySelector('[data-copy]')
    navigator.clipboard.writeText = writeText
    button.click()
    await soon()
    const copied = await navigator.clipboard.readText()
    const said = row.querySelector('[role="status"]').textContent
    navigator.clipboard.writeText = () => Promise.reject(new Error('blocked'))
    button.click()
    await soon()
    const [coin, networks] = [...row.querySelectorAll('summary > span')].map((s) => s.textContent.trim())
    rows.push({
      coin, networks, copied, said,
      selected: getSelection().toString().replace(/\\s/g, ''),
      qr: 'BarcodeDetector' in window ? (await new BarcodeDetector({ formats: ['qr_code'] }).detect(row.querySelector('img')))[0]?.rawValue : null,
      openRows: document.querySelectorAll('details[name="wallet"][open]').length,
    })
  }
  return { rows, kofi: document.querySelector('#kofi ~ a').href }
})()`

test('copying, selecting and scanning give the address of the coin and network in that row', { timeout: 60_000 }, async (t) => {
  for (const home of HOMES) {
    const reader = await browser.visitor('light')
    await reader.goto(`${home}support/`)
    const { rows, kofi } = await reader.run(TAKE_EVERY_ADDRESS)
    await reader.leave()
    assert.equal(kofi, 'https://ko-fi.com/linzeyan')
    assert.equal(rows.length, WALLETS.length)
    WALLETS.forEach(([coin, networks, address], i) => {
      const got = rows[i]
      const where = `${home} ${coin} on ${networks}`
      assert.equal(got.coin, coin, where)
      assert.deepEqual(got.networks.split(/, |、/), networks, where)
      assert.equal(got.copied, address, `${where}: Copy put a different address on the clipboard`)
      assert.equal(got.selected, address, `${where}: a blocked copy should leave the address selected`)
      assert.ok(got.said, `${where}: copying is not announced`)
      assert.equal(got.openRows, 1, `${where}: two addresses are open at once`)
      if (got.qr === null) t.diagnostic('QR code not checked: this Chrome has no BarcodeDetector')
      else assert.equal(got.qr, address, `${where}: the QR code holds a different address`)
    })
  }
})

test('every kind of page links to the support page in its header and its footer', { timeout: 60_000 }, async () => {
  for (const home of HOMES) {
    for (const path of ['', 'posts/', 'notes/', 'search/']) {
      const reader = await browser.visitor('light')
      await reader.goto(home + path)
      const links = await reader.run(`[...document.querySelectorAll('a[href$="${home}support/"]')].map((a) => a.closest('footer') ? 'footer' : a.closest('header, nav') ? 'header' : 'other')`)
      await reader.leave()
      for (const place of ['header', 'footer']) assert.ok(links.includes(place), `${home}${path}: no support link in the ${place} (found: ${links})`)
    }
  }
})
