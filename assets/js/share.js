(function () {
  'use strict';
  function track(action,method,url) {
    document.dispatchEvent(new CustomEvent('vission:engagement',{detail:{action:action,method:method,page:new URL(url).pathname}}));
  }
  document.querySelectorAll('[data-share-group]').forEach(function (group) {
    var url;
    try { url=new URL(group.getAttribute('data-share-url'));if(url.protocol!=='https:')return;url.search='';url.hash=''; } catch(error) { return; }
    var title=group.getAttribute('data-share-title')||document.title;
    var status=group.querySelector('[data-share-status]');
    if(!status)return;
    async function copy() {
      try {
        if(!navigator.clipboard || !navigator.clipboard.writeText)throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(url.href);
        status.textContent='Link copied.';track('share','clipboard',url.href);
      } catch(error) { status.textContent='Copy this link: '+url.href; }
    }
    var share=group.querySelector('[data-share]');
    var clipboard=group.querySelector('[data-copy-link]');
    if(share){share.hidden=false;share.addEventListener('click',async function(){
      if(typeof navigator.share!=='function'){await copy();return;}
      try {await navigator.share({title:title,url:url.href});status.textContent='Sharing opened.';track('share','native',url.href);}
      catch(error){if(error.name==='AbortError')status.textContent='Sharing canceled.';else await copy();}
    });}
    if(clipboard){clipboard.hidden=false;clipboard.addEventListener('click',copy);}
  });
  document.querySelectorAll('[data-feed-follow], a[href$="rss.xml"], a[href$="feed.json"]').forEach(function(link){
    link.addEventListener('click',function(){track('feed_follow_click',link.getAttribute('data-feed-follow')||'feed',location.origin+location.pathname);});
  });
})();
