(()=>{
  const root=document.documentElement,nav=document.querySelector('.nav');
  const onScroll=()=>nav.classList.toggle('scrolled',window.scrollY>50);
  window.addEventListener('scroll',onScroll,{passive:true});
  onScroll();

  const tog=document.querySelector('.nav-toggle'),links=document.querySelector('.nav-links');
  if(tog&&links){
    // The page behind the open menu is made inert so focus cannot land on it
    const covered=[...document.body.children].filter(el=>el!==nav&&el.tagName!=='SCRIPT');
    const isOpen=()=>links.classList.contains('open');
    const setMenu=open=>{
      tog.classList.toggle('active',open);
      links.classList.toggle('open',open);
      root.classList.toggle('menu-open',open);
      tog.setAttribute('aria-expanded',String(open));
      covered.forEach(el=>{el.inert=open});
      if(open)links.scrollTop=0;
    };
    tog.addEventListener('click',()=>setMenu(!isOpen()));
    nav.addEventListener('click',e=>{if(isOpen()&&e.target.closest('a'))setMenu(false)});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&isOpen()){setMenu(false);tog.focus()}});
    // Rotating or resizing up to the desktop nav must not leave the page locked
    window.addEventListener('resize',()=>{if(isOpen()&&getComputedStyle(tog).display==='none')setMenu(false)});
  }

  const yr=document.getElementById('yr');if(yr)yr.textContent=new Date().getFullYear();

  root.classList.add('js','js-ready');
})();
