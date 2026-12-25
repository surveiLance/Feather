// Most checks cover a returning player in Rally with Advanced controls.
// First-visit defaults are covered by test/menu.js.
export function returning(browser){
  const open=browser.newPage.bind(browser)
  browser.newPage=async options=>{
    const page=await open(options)
    await page.addInitScript(()=>{
      localStorage['feather.prefs']??='{"beginner":false}'
      // The host always wins the opening toss here. Its randomness has a unit test.
      const random=crypto.getRandomValues.bind(crypto)
      crypto.getRandomValues=a=>a.length===1?a.fill(0):random(a)
      localStorage['feather.rules']??='{"mode":"rally","level":"Easy"}'
    })
    return page
  }
  return browser
}
