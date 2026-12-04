import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within, fireEvent, act } from '@testing-library/react'
import App from './App.jsx'

const REPO = 'https://github.com/durva7px/Notion-Autolang'
const PROFILE = 'https://github.com/durva7px'
const CHROME_WEB_STORE = 'https://chromewebstore.google.com/detail/nnmaabjpgbadihiihdillmfnefjdfheh'

function renderAt(path) {
  window.history.replaceState(null, '', path)
  return render(<App />)
}

// The landing page's playground calls the backend on load.
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 503 })))
})
afterEach(() => vi.unstubAllGlobals())

const header = () => screen.getByRole('banner')
const footer = () => screen.getByRole('contentinfo')

describe.each(['/', '/faq', '/privacy', '/blog'])('Header on %s', path => {
  it('links to the blog next to FAQ', () => {
    renderAt(path)

    expect(within(header()).getByRole('link', { name: 'Blog' })).toHaveAttribute('href', '/blog')
  })

  it('links to the extension, then the Demo and Playground sections of the home page', () => {
    renderAt(path)
    const nav = within(header()).getByRole('navigation', { name: 'Main' })

    const extension = within(nav).getByRole('link', { name: 'Extension' })
    expect(extension).toHaveAttribute('href', CHROME_WEB_STORE)
    expect(extension).toHaveAttribute('target', '_blank')
    expect(extension).toHaveAttribute('rel', expect.stringContaining('noopener'))
    expect(within(nav).getByRole('link', { name: 'Demo' })).toHaveAttribute('href', '/#demo')
    expect(within(nav).getByRole('link', { name: 'Playground' })).toHaveAttribute('href', '/#playground')
    expect(within(nav).getAllByRole('link').map(link => link.textContent)).toEqual(['Extension', 'Demo', 'Playground'])
  })

  it('keeps About Us out of the navbar itself (it is under Resources)', () => {
    renderAt(path)

    expect(within(header()).queryByRole('link', { name: 'About Us' })).toBeNull()
  })

  it('has FAQ where Account used to be', () => {
    renderAt(path)

    expect(within(header()).getByRole('link', { name: 'FAQ' })).toHaveAttribute('href', '/faq')
    expect(within(header()).queryByRole('link', { name: /Account/i })).toBeNull()
  })

  it('no longer shows Support', () => {
    renderAt(path)

    expect(within(header()).queryByRole('link', { name: /Support/i })).toBeNull()
  })

  it('has a Resources menu, closed until opened', () => {
    renderAt(path)
    const button = within(header()).getByRole('button', { name: 'Resources' })

    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(within(header()).queryByRole('link', { name: 'GitHub Repository' })).toBeNull()
  })
})

describe('Resources menu (issue #20)', () => {
  const open = () => {
    renderAt('/faq')
    const button = within(header()).getByRole('button', { name: 'Resources' })
    fireEvent.click(button)
    return button
  }
  const menuLink = name => within(header()).queryByRole('link', { name })

  it('opens with About Us, the repository, Developer Connect, Issues and the privacy policy', () => {
    const button = open()

    expect(button).toHaveAttribute('aria-expanded', 'true')
    const links = within(screen.getByRole('list', { name: 'Resources' })).getAllByRole('link')
    expect(links.map(link => link.textContent)).toEqual([
      'About Us',
      'GitHub Repository',
      'Developer Connect',
      'Issues',
      'Privacy Policy',
    ])
  })

  it('opens GitHub links in a new tab and the privacy policy in place', () => {
    open()

    for (const [name, href] of [
      ['GitHub Repository', REPO],
      ['Developer Connect', PROFILE],
      ['Issues', `${REPO}/issues`],
    ]) {
      expect(menuLink(name)).toHaveAttribute('href', href)
      expect(menuLink(name)).toHaveAttribute('target', '_blank')
      expect(menuLink(name)).toHaveAttribute('rel', expect.stringContaining('noopener'))
    }
    expect(menuLink('Privacy Policy')).toHaveAttribute('href', '/privacy')
    expect(menuLink('Privacy Policy')).not.toHaveAttribute('target')
    expect(menuLink('About Us')).toHaveAttribute('href', '/#about')
    expect(menuLink('About Us')).not.toHaveAttribute('target')
  })

  it('closes on a second click', () => {
    const button = open()
    fireEvent.click(button)

    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(menuLink('Issues')).toBeNull()
  })

  it('closes on Escape and gives focus back to the button', () => {
    const button = open()
    fireEvent.keyDown(menuLink('Issues'), { key: 'Escape' })

    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button).toHaveFocus()
  })

  it('closes when you click elsewhere on the page', () => {
    const button = open()
    fireEvent.pointerDown(document.body)

    expect(button).toHaveAttribute('aria-expanded', 'false')
  })
})

describe('Highlighting where you are (issue #20)', () => {
  const nav = () => within(header()).getByRole('navigation', { name: 'Main' })
  const current = () =>
    within(header())
      .queryAllByRole('link')
      .filter(link => link.hasAttribute('aria-current'))
      .map(link => [link.textContent, link.getAttribute('aria-current')])

  it.each([
    ['/faq', 'FAQ'],
    ['/blog', 'Blog'],
    ['/blog/some-post', 'Blog'],
  ])('marks the page you are on: %s → %s', (path, label) => {
    renderAt(path)

    expect(current()).toEqual([[label, 'page']])
  })

  it('marks nothing at the top of the home page', () => {
    renderAt('/')

    expect(current()).toEqual([])
  })

  it('marks the home-page section you have scrolled to, and moves as you scroll', () => {
    renderAt('/')
    const place = (id, top, bottom) =>
      vi.spyOn(document.getElementById(id), 'getBoundingClientRect').mockReturnValue({ top, bottom })

    place('demo', 40, 900)
    act(() => fireEvent.scroll(window))
    expect(current()).toEqual([['Demo', 'location']])

    place('demo', -900, -40)
    place('playground', 60, 1000)
    act(() => fireEvent.scroll(window))
    expect(current()).toEqual([['Playground', 'location']])
    expect(within(nav()).getByRole('link', { name: 'Demo' })).not.toHaveAttribute('aria-current')
  })
})

describe('Sticky header', () => {
  const scrollTo = y => {
    window.scrollY = y
    fireEvent.scroll(window)
  }
  afterEach(() => {
    window.scrollY = 0
  })

  it('stays flat at the top of the page and lifts off the content once scrolled', () => {
    renderAt('/')
    expect(header()).toHaveAttribute('data-scrolled', 'false')

    act(() => scrollTo(400))
    expect(header()).toHaveAttribute('data-scrolled', 'true')

    act(() => scrollTo(0))
    expect(header()).toHaveAttribute('data-scrolled', 'false')
  })

  it('starts lifted when the page opens part-way down, e.g. at /#demo', () => {
    window.scrollY = 900
    renderAt('/faq')

    expect(header()).toHaveAttribute('data-scrolled', 'true')
  })
})

describe('Arriving on the home page from another page', () => {
  it('scrolls to the section named in the link, e.g. /#demo from the FAQ', () => {
    const scrolled = []
    const original = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function () {
      scrolled.push(this.id)
    }
    try {
      renderAt('/#demo')
    } finally {
      Element.prototype.scrollIntoView = original
    }

    expect(scrolled).toEqual(['demo'])
  })
})

describe.each(['/', '/faq', '/privacy'])('Footer on %s', path => {
  it('links to the privacy policy in the same tab', () => {
    renderAt(path)
    const link = within(footer()).getByRole('link', { name: /Privacy policy/i })

    expect(link).toHaveAttribute('href', '/privacy')
    expect(link).not.toHaveAttribute('target')
  })

  it('links to the GitHub repository in a new tab', () => {
    renderAt(path)
    const link = within(footer()).getByRole('link', { name: /GitHub Repository/i })

    expect(link).toHaveAttribute('href', REPO)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'))
  })

  it("links Developer Connect to the developer's GitHub profile in a new tab", () => {
    renderAt(path)
    const link = within(footer()).getByRole('link', { name: /Developer Connect/i })

    expect(link).toHaveAttribute('href', PROFILE)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'))
  })

  it('puts the two links on either side of the copyright', () => {
    renderAt(path)
    const repo = within(footer()).getByRole('link', { name: /GitHub Repository/i })
    const copyright = within(footer()).getByText(/All rights reserved/i)
    const profile = within(footer()).getByRole('link', { name: /Developer Connect/i })

    expect(repo.compareDocumentPosition(copyright) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(copyright.compareDocumentPosition(profile) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('drops Help, Support and Contact Us', () => {
    renderAt(path)

    expect(within(footer()).queryByRole('link', { name: /Help|Support|Contact/i })).toBeNull()
  })
})
