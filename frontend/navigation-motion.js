/* Expressive, physics-driven desktop motion: blur-morph page entry, FLIP active indicator glide,
   and interactive cursor-tracking card spotlight. Never interrupts polling or text input. */
let lastNavigationView='';
const prevActiveRects={nav:null,tab:null,seg:null};

function snapshotActiveRects(){
 if(typeof document==='undefined')return;
 const nav=document.querySelector('.sidebar .navlink.active');
 const tab=document.querySelector('.tabs .tab.active');
 const seg=document.querySelector('.segmented .active, .gcal-tab-btn.active');
 if(nav?.getBoundingClientRect)prevActiveRects.nav=nav.getBoundingClientRect();
 if(tab?.getBoundingClientRect)prevActiveRects.tab=tab.getBoundingClientRect();
 if(seg?.getBoundingClientRect)prevActiveRects.seg=seg.getBoundingClientRect();
}

function flipGlide(el,prevRect,axis){
 if(!el||!prevRect||typeof el.getBoundingClientRect!=='function'||typeof el.animate!=='function')return;
 const next=el.getBoundingClientRect();
 if(!next.width||!next.height)return;
 const dx=axis==='x'?prevRect.left-next.left:0;
 const dy=axis==='y'?prevRect.top-next.top:0;
 if(Math.abs(dx)<2&&Math.abs(dy)<2)return;
 el.animate(
  [{transform:`translate3d(${dx}px,${dy}px,0) scale(0.97)`},{transform:'translate3d(0,0,0) scale(1)'}],
  {duration:340,easing:'cubic-bezier(.22,1,.36,1)'}
 );
}

function animateNavigation(){
 const view=[state.page,state.page==='settings'?state.tab:'',state.page==='notes'?state.selected:state.page==='recordings'?state.libraryFolder:''].join(':');
 const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 if(!reduce){
  flipGlide(document.querySelector('.sidebar .navlink.active'),prevActiveRects.nav,'y');
  flipGlide(document.querySelector('.tabs .tab.active'),prevActiveRects.tab,'x');
  flipGlide(document.querySelector('.segmented .active, .gcal-tab-btn.active'),prevActiveRects.seg,'x');
 }
 if(view===lastNavigationView)return;
 lastNavigationView=view;
 if(reduce)return;
 const page=document.getElementById('main-page');
 const surface=state.page==='settings'?page?.querySelector('.settings-body'):page?.firstElementChild;
 surface?.animate?.(
  [
   {opacity:0,transform:'translateY(14px) scale(.988)',filter:'blur(4px)'},
   {opacity:1,transform:'translateY(0) scale(1)',filter:'blur(0px)'}
  ],
  {duration:360,easing:'cubic-bezier(.22,1,.36,1)'}
 );
 const cards=surface?.querySelectorAll('.home-choice,.bento-panel,.folder-card,.library-recording,.setting-card,.recent-note,.upcoming-mini-item,.local-model,.model-card,.deadline-card,.cal-cell');
 [...(cards||[])].slice(0,12).forEach((card,i)=>card.animate?.(
  [
   {opacity:0,transform:'translateY(14px) scale(.982)'},
   {opacity:1,transform:'translateY(0) scale(1)'}
  ],
  {duration:330,delay:i*28,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'}
 ));
}

/* Subtle cursor-tracking radial teal spotlight on interactive cards */
document.addEventListener('pointermove',e=>{
 const card=e.target?.closest?.('.home-choice,.bento-panel,.folder-card,.library-recording,.model-card,.deadline-card,.setting-card');
 if(!card||typeof card.getBoundingClientRect!=='function')return;
 const r=card.getBoundingClientRect();
 if(!r.width||!r.height)return;
 const x=((e.clientX-r.left)/r.width)*100;
 const y=((e.clientY-r.top)/r.height)*100;
 card.style.setProperty('--mx',x.toFixed(1)+'%');
 card.style.setProperty('--my',y.toFixed(1)+'%');
},{passive:true});

const beforeMotionRender=render;
render=function(){snapshotActiveRects();beforeMotionRender();animateNavigation();};
const beforeMotionRefresh=refreshPage;
refreshPage=function(){snapshotActiveRects();beforeMotionRefresh();animateNavigation();};
animateNavigation();
