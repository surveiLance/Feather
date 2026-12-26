// Vercel Web Analytics: counts visits, without cookies. Only on the real site.
// A private room's code sits after the # in its link, so that part never leaves.
export function countVisits(){
  if(!/\.vercel\.app$/.test(location.hostname))return
  window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)}
  window.va('beforeSend',event=>({...event,url:event.url.split('#')[0]}))
  const script=document.createElement('script')
  script.src='/_vercel/insights/script.js'
  script.defer=true
  document.head.append(script)
}
