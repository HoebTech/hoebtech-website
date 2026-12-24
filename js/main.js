(()=>{
  const root=document.documentElement,nav=document.querySelector('.nav');
  const onScroll=()=>nav.classList.toggle('scrolled',window.scrollY>50);
  window.addEventListener('scroll',onScroll,{passive:true});
  onScroll();

  const tog=document.querySelector('.nav-toggle'),links=document.querySelector('.nav-links');
  if(tog&&links){
    // Everything the open menu covers is made inert so focus cannot land behind it
    const covered=[nav.querySelector('.nav-logo'),...[...document.body.children].filter(el=>el!==nav&&el.tagName!=='SCRIPT')];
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
    links.addEventListener('click',e=>{if(isOpen()&&e.target.closest('a'))setMenu(false)});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&isOpen()){setMenu(false);tog.focus()}});
    // Rotating or resizing up to the desktop nav must not leave the page locked
    window.addEventListener('resize',()=>{if(isOpen()&&getComputedStyle(tog).display==='none')setMenu(false)});
  }

  const reveals=document.querySelectorAll('.reveal');
  if('IntersectionObserver' in window){
    const obs=new IntersectionObserver(e=>{e.forEach(x=>{if(x.isIntersecting){x.target.classList.add('vis');obs.unobserve(x.target)}})},{threshold:.1,rootMargin:'0px 0px -30px 0px'});
    reveals.forEach(el=>obs.observe(el));
  }else reveals.forEach(el=>el.classList.add('vis'));

  const yr=document.getElementById('yr');if(yr)yr.textContent=new Date().getFullYear();

  root.classList.add('js','js-ready');
})();
