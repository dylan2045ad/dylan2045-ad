// Optional GA4 measurement on the production Netlify site only.
(() => {
  'use strict';
  if (location.hostname !== 'dylan2045-ad.netlify.app' || navigator.globalPrivacyControl || navigator.doNotTrack === '1' || document.getElementById('dv-metrics')) return;
  const id = 'G-BMWC2MP7NY';
  const key = 'dv-analytics-choice-v1';
  const read = () => { try { return localStorage.getItem(key); } catch { return null; } };
  const control = document.createElement('div');
  control.id = 'dv-metrics';
  control.style.cssText = 'background:#071426;color:white;padding:12px;text-align:center;font:14px/1.5 system-ui;position:relative;z-index:3';
  const button = (label, action) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText = 'margin:5px;padding:7px 12px;border:1px solid #84ddee;border-radius:8px;color:white;background:#102641;cursor:pointer;font:inherit';
    b.onclick = action;
    control.append(b);
  };
  let active = false;
  function enable() {
    if (active) return;
    active = true;
    window.dataLayer = window.dataLayer || [];
    function tag(){window.dataLayer.push(arguments);}
    tag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    tag('js', new Date());
    const source = new URL(location.href);
    const page = new URL(location.pathname,location.origin);
    for (const k of ['utm_source','utm_medium','utm_campaign','utm_content']) {
      const v = source.searchParams.get(k);
      if (v && /^[a-zA-Z0-9_-]{1,80}$/.test(v)) page.searchParams.set(k,v);
    }
    tag('config',id,{page_location:page.href,cookie_domain:'none',allow_google_signals:false,allow_ad_personalization_signals:false});
    document.addEventListener('click',e=>{
      const link=e.target.closest('a[href]');
      if (!link || !active) return;
      const u=new URL(link.href,location.href);
      if (u.hostname==='payhip.com' && /^\/b\/[a-zA-Z0-9]+\/?$/.test(u.pathname)) {
        tag('event','offer_click',{offer_id:u.pathname.split('/')[2],transport_type:'beacon'});
      }
    });
    const script=document.createElement('script');
    script.async=true;
    script.src='https://www.googletagmanager.com/gtag/js?id='+id;
    document.head.append(script);
  }
  function choose(value) {
    try { localStorage.setItem(key,value); } catch {}
    if (value==='yes') enable();
    else if (active) {
      active=false;
      window['ga-disable-'+id]=true;
      document.cookie.split(';').forEach(c=>{
        const name=c.trim().split('=')[0];
        if (/^_ga($|_)/.test(name)) document.cookie=name+'=; Max-Age=0; path=/';
      });
      location.reload();
      return;
    }
    control.replaceChildren();
    control.style.position='relative';
    button('Analytics preferences',ask);
    document.body.append(control);
  }
  function ask() {
    control.replaceChildren('Allow Google Analytics cookies to measure page visits and product clicks? You can change this at the bottom of the page. ');
    button('Allow analytics',()=>choose('yes'));
    button('No thanks',()=>choose('no'));
    document.body.append(control);
    if (!read()) control.style.position='sticky', control.style.bottom='0';
  }
  const previous=read();
  if (previous==='yes'||previous==='no') choose(previous);
  else ask();
})();
