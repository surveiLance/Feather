// Most checks cover a returning player in Rally with Advanced controls.
// First-visit defaults are covered by test/menu.js.
export function returning(browser){
  const open=browser.newPage.bind(browser)
  browser.newPage=async options=>{
    const page=await open(options)
    await page.addInitScript(()=>{
      localStorage['feather.prefs']??='{"beginner":false}'
      localStorage['feather.rules']??='{"mode":"rally","level":"Easy"}'
    })
    return page
  }
  return browser
}
