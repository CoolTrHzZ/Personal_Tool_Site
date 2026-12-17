import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import TimestampTool from '../src/tools/packages/timestamp'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
let host, root, fetcher
const click = label => act(() => [...host.querySelectorAll('button')].find(node => node.textContent === label).click())
const number = () => host.querySelector('#timestamp-value')
const local = () => host.querySelector('#timestamp-date')
const instant = () => host.querySelector('.timestamp-instant code').textContent
function edit(node, value) {
  act(() => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), 'value').set.call(node, value)
    node.dispatchEvent(new Event(node.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
  })
}

beforeEach(() => {
  vi.stubEnv('TZ', 'America/New_York')
  fetcher = vi.fn(() => { throw new Error('Network is outside this synthetic timestamp flow') })
  vi.stubGlobal('fetch', fetcher)
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  act(() => root.render(h(MemoryRouter, null, h(TimestampTool))))
})
afterEach(() => {
  act(() => root.unmount()); host.remove()
  expect(fetcher).not.toHaveBeenCalled()
  vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals()
})

it.each(['1234.9', '-1234.9', '0.9', '-0.9'])(
  'keeps the accepted instant when fractional milliseconds %s are switched to seconds and back', value => {
    const unit = host.querySelector('#timestamp-unit')
    edit(unit, 'milliseconds')
    edit(number(), value)
    click('时间戳转时间')
    const accepted = { local: local().value, instant: instant() }
    expect(host.querySelector('[role="alert"]')).toBeNull()
    edit(unit, 'seconds')
    click('时间戳转时间')
    const actual = { local: local().value, instant: instant() }
    expect(actual, 'UNIT_SWITCH_MUST_KEEP_ACCEPTED_INSTANT:' + value +
      '; accepted=' + JSON.stringify(accepted) + '; actual=' + JSON.stringify(actual)).toEqual(accepted)
    edit(unit, 'milliseconds')
    click('时间戳转时间')
    expect({ local: local().value, instant: instant() }).toEqual(accepted)
    expect(host.querySelector('[role="alert"]')).toBeNull()
  },
)

it('clears the obsolete numeric error when a pasted millisecond timestamp is corrected by switching units', () => {
  const unit = host.querySelector('#timestamp-unit')
  edit(number(), '1700000000123')
  click('时间戳转时间')
  expect(host.querySelector('[role="alert"]').textContent).toContain('请输入有效时间戳')

  edit(unit, 'milliseconds')
  expect(number().value).toBe('1700000000123')
  expect(host.querySelector('[role="alert"]')).toBeNull()
  click('时间戳转时间')
  expect(instant()).toBe('2023-11-14T22:13:20.123Z')
})

it('keeps errors that switching units cannot correct', () => {
  const unit = host.querySelector('#timestamp-unit')
  edit(number(), 'not-a-timestamp')
  click('时间戳转时间')
  edit(unit, 'milliseconds')
  expect(host.querySelector('[role="alert"]').textContent).toContain('请输入有效时间戳')

  edit(local(), '')
  click('时间转时间戳')
  const dateError = host.querySelector('[role="alert"]').textContent
  edit(unit, 'seconds')
  expect(host.querySelector('[role="alert"]').textContent).toBe(dateError)
})
