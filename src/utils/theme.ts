export type Theme = 'light' | 'dark'

export function getTheme(): Theme {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
}

/** Sets light/dark on the page and remembers it in this browser (index.html reads it before first paint). */
export function setTheme(theme: Theme): void {
  document.documentElement.setAttribute('data-theme', theme)
  try {
    localStorage.setItem('hrms-theme', theme)
  } catch {
    // storage unavailable -- the choice lasts until reload
  }
}
