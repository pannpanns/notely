/* Lightweight 60 FPS GPU-only desktop motion: FLIP active indicator glide and
   crisp translate3d/opacity page transitions. Zero blur or pointermove repaints. */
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
  [{transform:`translate3d(${dx}px,${dy}px,0)`},{transform:'translate3d(0,0,0)'}],
  {duration:210,easing:'cubic-bezier(.22,1,.36,1)'}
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
   {opacity:0,transform:'translate3d(0,8px,0)'},
   {opacity:1,transform:'translate3d(0,0,0)'}
  ],
  {duration:190,easing:'cubic-bezier(.22,1,.36,1)'}
 );
}

const beforeMotionRender=render;
render=function(){snapshotActiveRects();beforeMotionRender();animateNavigation();};
const beforeMotionRefresh=refreshPage;
refreshPage=function(){snapshotActiveRects();beforeMotionRefresh();animateNavigation();};
animateNavigation();
