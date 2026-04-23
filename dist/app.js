window.__WISHES_CONFIG__ = Object.freeze({
    supabaseUrl: "https://iuhwxqindqixjbdblfby.supabase.co",
    supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml1aHd4cWluZHFpeGpiZGJsZmJ5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY2MTQ5ODEsImV4cCI6MjA5MjE5MDk4MX0.nFhJVrrys-s5s3qvLBTGc7YkymhtqIOk5R9VWANy12M"
  });

// ─── Device Capability Detection ───
  (function detectCapability() {
    var cores = navigator.hardwareConcurrency || 4;
    var ram   = navigator.deviceMemory || 4;
    var conn  = navigator.connection || {};
    var save  = conn.saveData || false;
    var slow  = conn.effectiveType === "2g" || conn.effectiveType === "slow-2g";
    if (cores <= 2 || ram <= 1 || save || slow) {
      document.body.classList.add("is-low-end");
    }
  })();

  var shell           = document.querySelector(".shell");
  var appMain         = document.getElementById("appMain");
  var coverScreen     = document.getElementById("coverScreen");
  var openInvitation  = document.getElementById("openInvitation");
  var petalRain       = document.getElementById("petalRain");
  var panelDots       = document.querySelector(".panel-dots");
  var panels          = Array.from(document.querySelectorAll("[data-panel]"));
  var panelVerse      = document.getElementById("panelVerse");
  var panelCountdown  = document.getElementById("panelCountdown");
  var panelWishes     = document.getElementById("panelWishes");
  var panelRekening   = document.getElementById("panelRekening");
  var panelGallery    = document.getElementById("panelGallery");
  var panelClosing    = document.getElementById("panelClosing");
  var lightbox        = document.getElementById("specimenPhotoLightbox");
  var lightboxImg     = document.getElementById("specimenPhotoLightboxImage");
  var lightboxName    = document.getElementById("specimenPhotoLightboxName");
  var lightboxRole    = document.getElementById("specimenPhotoLightboxRole");
  var lightboxClose   = document.getElementById("specimenPhotoLightboxClose");
  var bgMusic         = document.getElementById("bgMusic");
  var musicToggle     = document.getElementById("musicToggle");
  var musicLabel      = musicToggle ? musicToggle.querySelector(".music-toggle__label") : null;
  var photoTriggers   = Array.from(document.querySelectorAll(".specimen-photo-trigger"));
  var activeTrigger   = null;
  var suppressPhotoClickUntil = 0;

  if (panelDots) {
    if (panels.length > 1) panelDots.innerHTML = panels.map(function(_,i){ return '<div class="panel-dot'+(i===0?" is-active":"")+'"></div>'; }).join("");
    else panelDots.hidden = true;
  }
  var dots = Array.from(document.querySelectorAll(".panel-dot"));
  var panelIndexMap = new Map();
  panels.forEach(function(panel,index){ panelIndexMap.set(panel,index); });
  var previewPanelMap = {
    verse: panelVerse,
    countdown: panelCountdown,
    wishes: panelWishes,
    rekening: panelRekening,
    gift: panelRekening,
    gallery: panelGallery,
    closing: panelClosing,
    final: panelClosing,
    end: panelClosing
  };

  // ─── URL guest name ───
  function normalizeGuest(v){ return String(v||"").replace(/\+/g," ").replace(/[_-]+/g," ").trim().replace(/\s+/g," "); }
  function decodeSegment(v){ if(!v) return ""; try{ return normalizeGuest(decodeURIComponent(v)); } catch(e){ return normalizeGuest(v); } }
  function guestFromPath(){
    var p=window.location.pathname.split("/").filter(Boolean);
    if(!p.length) return "";
    if(["to","guest","tamu","u","invite"].indexOf(p[0])!==-1&&p.length>=2) return decodeSegment(p.slice(1).join(" "));
    return "";
  }
  var params = new URLSearchParams(window.location.search);
  var rawGuest = normalizeGuest((params.get("to")||params.get("guest")||params.get("nama")||params.get("name")||params.get("n")||guestFromPath()||"").trim());
  var previewOpen = params.get("preview")==="open"||params.get("open")==="1";
  var previewPanelName = String(params.get("panel")||params.get("slide")||"").toLowerCase();
  var previewGalleryPage = Math.max(0,(parseInt(params.get("galleryPage")||params.get("gallery")||"1",10)||1)-1);
  var guestName = rawGuest||"Bapak/Ibu/Saudara/i";
  var cgn = document.getElementById("coverGuestName");
  if (cgn) cgn.textContent = guestName;
  document.title = "Undangan Farhan & Chika"+(rawGuest?" – "+guestName:"");

  var motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var OPEN_MS = 980, LOADER_MS = 4300;
  var LOADER_HINTS = ["Membuka undangan…","Menyiapkan momen…","Sebentar lagi…"];
  var RETURN_PULL = 96, RETURN_WHEEL = 150, MAIN_WHEEL_DAMPING = 0.42;
  var isLowEnd = document.body.classList.contains("is-low-end");
  var isOpening = false, activePanel = null;
  var raf = 0, loaderCT = 0, loaderHT = 0, loaderIT = 0;
  var touchStartY = 0, touchMaxDelta = 0, touchEligible = false;
  var wheelIntent = 0, wheelResetT = 0;
  var wheelScrollFrame = 0, wheelScrollTarget = 0;

  function clamp(v,mn,mx){ return Math.min(mx,Math.max(mn,v)); }
  function scheduleIdle(fn){ if(typeof requestIdleCallback==="function") requestIdleCallback(fn,{timeout:1200}); else setTimeout(fn,120); }
  function stopMainWheelMotion(){
    if(wheelScrollFrame){
      cancelAnimationFrame(wheelScrollFrame);
      wheelScrollFrame=0;
    }
    wheelScrollTarget=appMain?appMain.scrollTop:0;
  }
  function getNestedScrollable(el){
    var node=el;
    while(node&&node!==appMain){
      if(node instanceof HTMLElement){
        var style=getComputedStyle(node);
        if(/(auto|scroll)/.test(style.overflowY)&&node.scrollHeight>node.clientHeight+1) return node;
      }
      node=node.parentElement;
    }
    return null;
  }
  function canScrollNested(node,deltaY){
    if(!node) return false;
    if(deltaY<0) return node.scrollTop>0;
    return node.scrollTop+node.clientHeight<node.scrollHeight-1;
  }
  function smoothMainWheel(deltaY){
    if(!appMain) return;
    var maxScroll=Math.max(0,appMain.scrollHeight-appMain.clientHeight);
    if(!wheelScrollFrame) wheelScrollTarget=appMain.scrollTop;
    wheelScrollTarget=clamp(wheelScrollTarget+deltaY*MAIN_WHEEL_DAMPING,0,maxScroll);
    if(wheelScrollFrame) return;
    function step(){
      if(!appMain){ wheelScrollFrame=0; return; }
      var distance=wheelScrollTarget-appMain.scrollTop;
      if(Math.abs(distance)<0.6){
        appMain.scrollTop=wheelScrollTarget;
        wheelScrollFrame=0;
        return;
      }
      appMain.scrollTop+=distance*0.22;
      wheelScrollFrame=requestAnimationFrame(step);
    }
    wheelScrollFrame=requestAnimationFrame(step);
  }
  function fallbackCopyText(t,cb){
    var ta=document.createElement("textarea");
    ta.value=t;
    ta.style.cssText="position:fixed;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    cb();
  }
  function copyText(t,cb){
    if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(cb).catch(function(){ fallbackCopyText(t,cb); });
    else fallbackCopyText(t,cb);
  }

  // ─── IntersectionObserver ───
  if (typeof IntersectionObserver !== "undefined") {
    var obs = new IntersectionObserver(function(entries){
      entries.forEach(function(e){ e.target.classList.toggle("is-visible",e.isIntersecting); });
    },{ threshold:0.1, root:appMain });
    panels.forEach(function(p){ obs.observe(p); });
  } else {
    panels.forEach(function(p){ p.classList.add("is-visible"); });
  }

  function primeImages(){ ["shaffa-0904.jpg","shaffa-0972.jpg"].forEach(function(s){ var i=new Image(); i.decoding="async"; i.src=s; }); }

  function scrollToPanel(p){ if(!p) return; appMain.scrollTo({ top:p.offsetTop, behavior: motionQuery.matches?"auto":"smooth" }); }
  function syncPanelState(panel,isActive){
    if(!panel) return;
    panel.classList.toggle("is-active",isActive);
    var panelIndex=panelIndexMap.get(panel);
    if(panelIndex !== undefined && dots[panelIndex]) dots[panelIndex].classList.toggle("is-active",isActive);
  }
  function setActivePanel(p){
    if(!p||p===activePanel) return;
    syncPanelState(activePanel,false);
    syncPanelState(p,true);
    activePanel=p;
  }
  function centerPanel(){
    raf=0;
    if(!appMain||!panels.length) return;
    var rc=appMain.getBoundingClientRect(), cy=rc.top+(rc.height||window.innerHeight)/2;
    var near=panels[0], nd=Infinity;
    panels.forEach(function(p){ var r=p.getBoundingClientRect(), d=Math.abs(r.top+r.height/2-cy); if(d<nd){nd=d;near=p;} });
    setActivePanel(near);
  }
  function requestCenter(){ if(raf) return; raf=requestAnimationFrame(centerPanel); }

  function getPreviewTarget(){
    if(!previewPanelName) return null;
    if(previewPanelName==="story"||previewPanelName==="cover") return panels[0]||null;
    return previewPanelMap[previewPanelName]||document.getElementById(previewPanelName)||null;
  }

  if(panels[0]) setActivePanel(panels[0]);

  var loaderScreen=document.getElementById("loaderScreen"), loaderBar=document.getElementById("loaderBar");
  var loaderBarWrap=document.getElementById("loaderBarWrap"), loaderHint=document.getElementById("loaderHint");

  function clearLoaderTimers(){ clearTimeout(loaderCT); clearTimeout(loaderHT); clearInterval(loaderIT); loaderCT=loaderHT=loaderIT=0; }

  function syncMusic(playing){
    if(!musicToggle) return;
    musicToggle.setAttribute("aria-pressed",playing?"true":"false");
    musicToggle.setAttribute("aria-label",playing?"Jeda musik latar":"Putar musik latar");
    if(musicLabel) musicLabel.textContent=playing?"Musik On":"Musik Off";
  }
  function pauseMusic(reset){
    if(!bgMusic) return;
    bgMusic.pause();
    if(reset){ try{ bgMusic.currentTime=0; } catch(e){} }
    syncMusic(false);
  }
  function playMusic(){
    if(!bgMusic) return;
    var p=bgMusic.play();
    if(p&&typeof p.then==="function") p.then(function(){ syncMusic(true); }).catch(function(){ syncMusic(!bgMusic.paused); });
    else syncMusic(!bgMusic.paused);
  }

  function resetReturn(){ touchEligible=false; touchStartY=0; touchMaxDelta=0; wheelIntent=0; if(wheelResetT){ clearTimeout(wheelResetT); wheelResetT=0; } }
  function canReturn(){ return !!(appMain&&panels[0]&&!isOpening&&shell.classList.contains("is-opened")&&activePanel===panels[0]&&appMain.scrollTop<=4); }
  function isLightboxOpen(){ return !!(lightbox&&lightbox.classList.contains("is-open")); }

  function closeLightbox(restoreFocus){
    if(!isLightboxOpen()) return;
    lightbox.classList.remove("is-open"); lightbox.setAttribute("aria-hidden","true");
    shell.classList.remove("is-photo-open");
    var ft=activeTrigger; activeTrigger=null;
    setTimeout(function(){ if(lightboxImg&&!isLightboxOpen()){ lightboxImg.removeAttribute("src"); lightboxImg.alt=""; } },320);
    if(restoreFocus!==false&&ft&&ft.focus) ft.focus();
  }
  function openLightbox(trigger){
    if(!lightbox||!lightboxImg||!trigger) return;
    activeTrigger=trigger;
    lightboxImg.src=trigger.dataset.photoSrc||"";
    lightboxImg.alt=trigger.dataset.photoAlt||"Foto mempelai";
    if(lightboxName) lightboxName.textContent=trigger.dataset.photoName||"";
    if(lightboxRole) lightboxRole.textContent=trigger.dataset.photoRole||"";
    shell.classList.add("is-photo-open");
    lightbox.classList.add("is-open"); lightbox.setAttribute("aria-hidden","false");
    requestAnimationFrame(function(){ if(lightboxClose) lightboxClose.focus(); });
  }

  function finishOpening(){
    if(isLightboxOpen()) closeLightbox(false);
    shell.classList.remove("is-opening"); shell.classList.add("is-opened");
    shell.classList.remove("is-photo-open");
    coverScreen.classList.remove("is-opening"); coverScreen.classList.add("is-hidden");
    coverScreen.setAttribute("aria-hidden","true");
    appMain.scrollTop=0;
    var pt=getPreviewTarget();
    if(pt&&pt.offsetTop>0) appMain.scrollTop=pt.offsetTop;
    if(pt) setActivePanel(pt);
    isOpening=false; resetReturn(); requestCenter();
  }
  function showCover(){
    if(isLightboxOpen()) closeLightbox(false);
    pauseMusic(true); clearLoaderTimers();
    shell.classList.remove("is-opening","is-opened","is-photo-open");
    coverScreen.classList.remove("is-opening","is-hidden");
    coverScreen.style.transition=""; coverScreen.setAttribute("aria-hidden","false");
    openInvitation.disabled=false;
    appMain.scrollTop=0;
    if(panels[0]) setActivePanel(panels[0]);
    if(loaderScreen){ loaderScreen.classList.remove("is-visible","is-out"); loaderScreen.setAttribute("aria-hidden","true"); }
    isOpening=false; resetReturn(); requestCenter();
  }
  function showLoader(onDone){
    if(!loaderScreen){ if(onDone) onDone(); return; }
    clearLoaderTimers();
    void loaderScreen.offsetWidth;
    loaderScreen.classList.remove("is-out"); loaderScreen.classList.add("is-visible");
    loaderScreen.setAttribute("aria-hidden","false");
    if(loaderBar){
      loaderBar.style.transition="none"; loaderBar.style.width="0%";
      if(loaderBarWrap) loaderBarWrap.setAttribute("aria-valuenow","0");
      void loaderBar.offsetWidth;
      loaderBar.style.transition="width "+LOADER_MS+"ms cubic-bezier(0.4,0,0.2,1)";
      loaderBar.style.width="100%";
      if(loaderBarWrap) loaderBarWrap.setAttribute("aria-valuenow","100");
    }
    if(loaderHint){
      var hi=0; loaderHint.textContent=LOADER_HINTS[hi];
      loaderIT=setInterval(function(){ hi=(hi+1)%LOADER_HINTS.length; loaderHint.textContent=LOADER_HINTS[hi]; }, LOADER_MS/LOADER_HINTS.length);
    }
    loaderCT=setTimeout(function(){
      loaderScreen.classList.add("is-out"); loaderScreen.setAttribute("aria-hidden","true");
      loaderHT=setTimeout(function(){ loaderScreen.classList.remove("is-visible","is-out"); clearLoaderTimers(); if(onDone) onDone(); }, 640);
    }, LOADER_MS);
  }
  function returnToCover(){
    if(!canReturn()) return;
    pauseMusic(true); isOpening=true; openInvitation.disabled=true; resetReturn();
    if(motionQuery.matches){ showCover(); return; }
    showLoader(showCover);
  }
  function openCard(){
    if(isOpening||coverScreen.classList.contains("is-hidden")) return;
    isOpening=true; openInvitation.disabled=true; resetReturn();
    playMusic();
    if(motionQuery.matches){ finishOpening(); return; }
    var done=false;
    function afterCover(){ if(done) return; done=true; coverScreen.classList.remove("is-opening"); coverScreen.classList.add("is-hidden"); coverScreen.setAttribute("aria-hidden","true"); showLoader(finishOpening); }
    coverScreen.classList.add("is-opening");
    coverScreen.addEventListener("animationend",afterCover,{once:true});
    setTimeout(afterCover, OPEN_MS+80);
  }

  openInvitation.addEventListener("click",openCard);
  openInvitation.addEventListener("touchend",function(e){ e.preventDefault(); openCard(); },{passive:false});

  if(bgMusic){
    bgMusic.volume=0.72;
    bgMusic.addEventListener("play",function(){ syncMusic(true); });
    bgMusic.addEventListener("pause",function(){ syncMusic(false); });
    bgMusic.addEventListener("ended",function(){ syncMusic(false); });
  }
  if(musicToggle){
    musicToggle.addEventListener("click",function(){
      if(!bgMusic) return;
      bgMusic.paused ? playMusic() : pauseMusic();
    });
  }
  syncMusic(false);

  if(previewOpen){
    coverScreen.style.transition="none"; openInvitation.disabled=true; finishOpening();
    requestAnimationFrame(function(){ coverScreen.style.transition=""; });
  }

  // ─── Resize ───
  var resizeT=0;
  window.addEventListener("resize",function(){
    if(resizeT) return;
    resizeT=setTimeout(function(){ resizeT=0; requestCenter(); },120);
  });

  if(appMain){
    appMain.addEventListener("scroll",requestCenter,{passive:true});
    if(document.fonts&&document.fonts.ready) document.fonts.ready.then(requestCenter);

    // Pull-to-cover (touch)
    appMain.addEventListener("touchstart",function(e){
      var t=e.touches[0], el=e.target instanceof Element?e.target:null;
      stopMainWheelMotion();
      touchEligible=!!t&&!(el&&el.closest("button,a,input,textarea,select,label"))&&canReturn();
      touchStartY=t?t.clientY:0; touchMaxDelta=0;
    },{passive:true});
    appMain.addEventListener("touchmove",function(e){
      if(!touchEligible) return;
      var t=e.touches[0]; if(!t) return;
      touchMaxDelta=Math.max(touchMaxDelta,t.clientY-touchStartY);
    },{passive:true});
    appMain.addEventListener("touchend",function(){
      if(touchEligible&&touchMaxDelta>=RETURN_PULL) returnToCover();
      touchEligible=false; touchMaxDelta=0;
    },{passive:true});
    appMain.addEventListener("touchcancel",resetReturn,{passive:true});

    // Wheel-to-cover
    appMain.addEventListener("wheel",function(e){
      var target=e.target instanceof Element?e.target:null;
      var nestedScrollable=getNestedScrollable(target);
      if(nestedScrollable&&canScrollNested(nestedScrollable,e.deltaY)){
        resetReturn();
        stopMainWheelMotion();
        return;
      }
      if(canReturn()){
        if(e.deltaY>=0){ wheelIntent=0; return; }
        wheelIntent+=Math.abs(e.deltaY); e.preventDefault();
        if(wheelResetT) clearTimeout(wheelResetT);
        wheelResetT=setTimeout(function(){ wheelIntent=0; wheelResetT=0; },180);
        if(wheelIntent>=RETURN_WHEEL) returnToCover();
        return;
      }
      resetReturn();
      if(Math.abs(e.deltaY)<0.5) return;
      e.preventDefault();
      smoothMainWheel(e.deltaY);
    },{passive:false});

    requestCenter();
  }

  // ─── Petals ───
  (function(){
    if(!petalRain||motionQuery.matches) return;
    var radii=["62% 38% 60% 40% / 42% 58% 42% 58%","58% 42% 66% 34% / 38% 62% 40% 60%","64% 36% 52% 48% / 46% 54% 44% 56%"];
    var count=isLowEnd?4:(navigator.hardwareConcurrency>=6?11:7);
    var frag=document.createDocumentFragment();
    for(var i=0;i<count;i++){
      var p=document.createElement("span"); p.className="petal";
      var s=7+Math.random()*6;
      p.style.cssText="--size:"+s.toFixed(2)+"px;--left:"+(Math.random()*100).toFixed(2)+"%;"
        +"--drift:"+(-10+Math.random()*20).toFixed(2)+"vw;"
        +"--duration:"+(8.2+Math.random()*5.2).toFixed(2)+"s;"
        +"--delay:"+(Math.random()*-12).toFixed(2)+"s;"
        +"--spin:"+(160+Math.random()*260).toFixed(0)+"deg;"
        +"--opacity:"+(0.32+Math.random()*0.22).toFixed(2)+";"
        +"--blur:"+(isLowEnd?0:(Math.random()>0.78?Math.random()*0.35:0)).toFixed(2)+"px;"
        +"--scale:"+(0.72+Math.random()*0.22).toFixed(2)+";"
        +"--tilt:"+(12+Math.random()*22).toFixed(2)+";"
        +"--roll:"+(-26+Math.random()*52).toFixed(2)+";"
        +"--rz-start:"+(-90+Math.random()*180).toFixed(0)+"deg;"
        +"--petal-radius:"+radii[i%radii.length]+";";
      frag.appendChild(p);
    }
    petalRain.appendChild(frag);
  })();

  scheduleIdle(primeImages);

  // ─── Cue buttons ───
  function makeCue(btn,target){
    if(!btn||!target) return;
    var sy=0, suppressUntil=0, THRESH=52;
    btn.addEventListener("click",function(e){ if(Date.now()<suppressUntil){e.preventDefault();return;} scrollToPanel(target); });
    btn.addEventListener("touchstart",function(e){ sy=e.changedTouches[0]?e.changedTouches[0].clientY:0; },{passive:true});
    btn.addEventListener("touchend",function(e){
      var ey=e.changedTouches[0]?e.changedTouches[0].clientY:sy;
      if((ey-sy)<=-THRESH){ suppressUntil=Date.now()+420; e.preventDefault(); scrollToPanel(target); }
    },{passive:false});
  }
  [
    ["storyVerseCue", panelVerse],
    ["verseCountdownCue", panelCountdown],
    ["countdownWishesCue", panelWishes],
    ["wishesRekeningSue", panelRekening],
    ["rekeningGalleryCue", panelGallery],
    ["galleryClosingCue", panelClosing],
    ["closingRestartCue", panels[0]]
  ].forEach(function(cue){ makeCue(document.getElementById(cue[0]), cue[1]); });

  // ─── Photo lightbox — long press on touch, click on desktop ───
  photoTriggers.forEach(function(trigger){
    var holdTimer=0, holdOpened=false, startX=0, startY=0;
    function clearHoldState(){
      if(holdTimer){ clearTimeout(holdTimer); holdTimer=0; }
      trigger.classList.remove("is-pressing");
    }
    function beginHold(x,y){
      holdOpened=false;
      startX=x; startY=y;
      trigger.classList.add("is-pressing");
      holdTimer=setTimeout(function(){
        holdTimer=0;
        holdOpened=true;
        trigger.classList.remove("is-pressing");
        trigger.classList.add("is-held");
        openLightbox(trigger);
        setTimeout(function(){ trigger.classList.remove("is-held"); },260);
      },420);
    }
    trigger.addEventListener("touchstart",function(e){
      var t=e.touches[0];
      if(!t) return;
      suppressPhotoClickUntil=Date.now()+900;
      beginHold(t.clientX,t.clientY);
    },{passive:true});
    trigger.addEventListener("touchmove",function(e){
      var t=e.touches[0];
      if(!t||!holdTimer) return;
      if(Math.abs(t.clientX-startX)>14||Math.abs(t.clientY-startY)>14) clearHoldState();
    },{passive:true});
    trigger.addEventListener("touchend",function(){
      clearHoldState();
      if(holdOpened) return;
    },{passive:true});
    trigger.addEventListener("touchcancel",clearHoldState,{passive:true});
    trigger.addEventListener("mousedown",function(e){
      if(e.button!==0) return;
      trigger.classList.add("is-pressing");
    });
    trigger.addEventListener("mouseup",function(){ trigger.classList.remove("is-pressing"); });
    trigger.addEventListener("mouseleave",function(){ trigger.classList.remove("is-pressing"); });
    trigger.addEventListener("blur",function(){ clearHoldState(); trigger.classList.remove("is-held"); });
    trigger.addEventListener("contextmenu",function(e){
      if(trigger.classList.contains("is-pressing")) e.preventDefault();
    });
    trigger.addEventListener("click",function(e){
      if(Date.now()<suppressPhotoClickUntil){
        e.preventDefault();
        return;
      }
      openLightbox(trigger);
    });
  });
  appMain.addEventListener("click",function(e){
    var target=e.target instanceof Element?e.target:null;
    if(!target) return;
    if(target.closest("[data-photo-close]")){
      closeLightbox();
      return;
    }
    var btn=target.closest(".rekening-copy-btn");
    if(!btn||!btn.dataset.copy) return;
    var num=btn.dataset.copy, orig=btn.innerHTML;
    copyText(num,function(){
      btn.classList.add("is-copied");
      btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:10px;height:10px;stroke:currentColor"><polyline points="20 6 9 17 4 12"></polyline></svg> Tersalin!';
      setTimeout(function(){
        btn.classList.remove("is-copied");
        btn.innerHTML=orig;
      },2200);
    });
  });
  if(lightboxClose) lightboxClose.addEventListener("click",function(){ closeLightbox(); });

  // ─── Ucapan & Doa ───
  (function initWishes(){
    var feed=document.getElementById("wishesFeed");
    var nameInput=document.getElementById("wishesName");
    var msgInput=document.getElementById("wishesMsg");
    var attendanceInput=document.getElementById("wishesAttendance");
    var stickerInput=document.getElementById("wishesSticker");
    var submitBtn=document.getElementById("wishesSubmit");
    var charCount=document.getElementById("wishesCharCount");
    var totalEl=document.getElementById("wishesTotal");
    var moreBtn=document.getElementById("wishesMoreBtn");
    var form=document.getElementById("wishesForm");
    var attendanceBtns=form?Array.from(form.querySelectorAll("[data-attendance]")):[];
    var stickerBtns=form?Array.from(form.querySelectorAll("[data-sticker]")):[];
    var stickerToggle=document.getElementById("wishesStickerToggle");
    var stickerToggleText=document.getElementById("wishesStickerToggleText");
    var stickerToggleChevron=document.getElementById("wishesStickerToggleChevron");
    var stickerPreview=document.getElementById("wishesStickerPreview");
    var stickerPicker=document.getElementById("wishesStickerPicker");
    var warningEl=document.getElementById("wishesWarning");
    var wishesModal=document.getElementById("wishesModal");
    var wishesModalList=document.getElementById("wishesModalList");
    var wishesModalClose=document.getElementById("wishesModalClose");
    var wishesModalPrev=document.getElementById("wishesModalPrev");
    var wishesModalNext=document.getElementById("wishesModalNext");
    var wishesModalPageEl=document.getElementById("wishesModalPage");
    var wishesModalSummary=document.getElementById("wishesModalSummary");
    var wishesDetail=document.getElementById("wishesDetail");
    var wishesDetailClose=document.getElementById("wishesDetailClose");
    var wishesDetailTitle=document.getElementById("wishesDetailTitle");
    var wishesDetailAttendance=document.getElementById("wishesDetailAttendance");
    var wishesDetailTime=document.getElementById("wishesDetailTime");
    var wishesDetailSticker=document.getElementById("wishesDetailSticker");
    var wishesDetailLead=document.getElementById("wishesDetailLead");
    var wishesDetailMessage=document.getElementById("wishesDetailMessage");
    var API="/api/wishes", submitting=false;
    var wishesPublicConfig=window.__WISHES_CONFIG__||{};
    var FILE_PREVIEW_WARNING="Mode preview file tidak mendukung kirim ucapan. Jalankan lewat server lokal atau deploy Netlify.";
    var STATIC_SERVER_WARNING="Server statis yang sedang dipakai tidak mendukung POST /api/wishes. Jalankan npm start, Netlify, atau aktifkan fallback Supabase publik.";
    var VISIBLE_WISHES_LIMIT=3, MODAL_PAGE_SIZE=4, wishesListCache=[], wishesModalPageIndex=0, wishesDetailReturnEl=null;
    var warningKind="";
    if(!feed) return;

    var ATTENDANCE_LABELS={
      hadir:"Hadir",
      masih_diusahakan:"Belum Pasti",
      berhalangan:"Berhalangan",
      belum_konfirmasi:"Belum Konfirmasi"
    };
    function norm(item){
      return {
        name:item&&item.name||"Tamu Undangan",
        msg:item&&item.msg||"",
        ts:item&&item.createdAt?Date.parse(item.createdAt):(item&&item.ts||null),
        time:item&&item.time||"",
        attendanceStatus:item&&item.attendanceStatus||item&&item.attendance||"belum_konfirmasi",
        sticker:item&&item.sticker||""
      };
    }
    function esc(s){ return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
    function relTime(ts){ if(!ts) return ""; var d=Date.now()-ts, m=Math.floor(d/60000); if(m<1) return "Baru saja"; if(m<60) return m+" menit lalu"; var h=Math.floor(m/60); if(h<24) return h+" jam lalu"; return Math.floor(h/24)+" hari lalu"; }
    function attendanceLabel(status){ return ATTENDANCE_LABELS[status]||ATTENDANCE_LABELS.belum_konfirmasi; }
    function isFilePreview(){ return window.location.protocol==="file:"; }
    function setInvalid(el,invalid){
      if(!el) return;
      el.classList.toggle("is-invalid",!!invalid);
      el.setAttribute("aria-invalid",invalid?"true":"false");
    }
    function clearInvalidStates(){
      setInvalid(nameInput,false);
      setInvalid(msgInput,false);
      setInvalid(stickerToggle,false);
    }
    function showWarning(message,kind){
      if(!warningEl) return;
      warningKind=kind||"validation";
      warningEl.hidden=!message;
      warningEl.textContent=message||"";
    }
    function hideWarning(kind){
      if(!warningEl) return;
      if(kind&&warningKind&&warningKind!==kind) return;
      warningKind="";
      warningEl.hidden=true;
      warningEl.textContent="";
    }
    function maybeClearValidationWarning(){
      if(warningKind!=="validation") return;
      var hasName=!!String(nameInput&&nameInput.value||"").trim();
      var hasSticker=!!String(stickerInput&&stickerInput.value||"").trim();
      var hasMsg=!!String(msgInput&&msgInput.value||"").trim();
      if(hasName&&hasSticker&&hasMsg) hideWarning("validation");
    }
    function buildMissingMessage(missing){
      if(!missing.length) return "";
      if(missing.length===1) return missing[0]+" wajib diisi.";
      return missing.slice(0,-1).join(", ")+" dan "+missing[missing.length-1]+" wajib diisi.";
    }
    function resolveRequestMessage(err,fallback){
      var message=err&&err.message?String(err.message):String(fallback||"Ucapan belum tersedia.");
      if(isFilePreview()) return FILE_PREVIEW_WARNING;
      if(err&&typeof err.status==="number"&&(err.status===405||err.status===501)) return STATIC_SERVER_WARNING;
      if(/failed to fetch|networkerror|load failed|network request failed/i.test(message)) {
        return "Koneksi ke server ucapan gagal. Pastikan situs dibuka lewat server lokal, Netlify, atau fallback Supabase publik aktif.";
      }
      return message||fallback||"Ucapan belum tersedia.";
    }
    function getPublicSupabaseConfig(){
      var url=String(wishesPublicConfig&&wishesPublicConfig.supabaseUrl||"").trim();
      var key=String(wishesPublicConfig&&wishesPublicConfig.supabaseAnonKey||"").trim();
      if(!url||!key) return null;
      if(url.indexOf("https://iuhwxqindqixjbdblfby.supabase.co")!==-1||key.indexOf("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml1aHd4cWluZHFpeGpiZGJsZmJ5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY2MTQ5ODEsImV4cCI6MjA5MjE5MDk4MX0.nFhJVrrys-s5s3qvLBTGc7YkymhtqIOk5R9VWANy12M")!==-1) return null;
      return { url:url.replace(/\/+$/,""), key:key };
    }
    function createStatusError(message,status){
      var error=new Error(message||"Request wishes gagal.");
      error.status=status;
      return error;
    }
    function parseApiErrorPayload(text,fallback){
      if(!text) return fallback;
      try{
        var payload=JSON.parse(text);
        return payload&&payload.error||payload&&payload.message||fallback;
      }catch(e){
        return fallback||text;
      }
    }
    function mapSupabaseRow(row){
      return norm({
        id:row&&row.id,
        name:row&&row.name,
        msg:row&&row.msg,
        attendanceStatus:row&&row.attendance_status,
        sticker:row&&row.sticker,
        createdAt:row&&row.created_at
      });
    }
    function shouldFallbackToPublicSupabase(err){
      if(!getPublicSupabaseConfig()) return false;
      if(!err) return true;
      var status=typeof err.status==="number"?err.status:0;
      if(status===400) return false;
      return true;
    }
    async function fetchWishesFromApi(){
      var r=await fetch(API,{headers:{"Accept":"application/json"}});
      var text=await r.text();
      if(!r.ok) throw createStatusError(parseApiErrorPayload(text,"Ucapan belum bisa dimuat."),r.status);
      var payload=text?JSON.parse(text):{};
      if(Array.isArray(payload&&payload.data)) return payload.data.map(norm);
      return [];
    }
    async function requestPublicSupabase(search,init,fallbackMessage){
      var cfg=getPublicSupabaseConfig();
      if(!cfg) throw new Error("Fallback Supabase publik belum dikonfigurasi.");
      var headers=Object.assign({
        apikey:cfg.key,
        authorization:"Bearer "+cfg.key,
        accept:"application/json"
      },init&&init.headers||{});
      var r=await fetch(cfg.url+"/rest/v1/wishes"+search,Object.assign({},init,{ headers:headers }));
      var text=await r.text();
      if(!r.ok) throw createStatusError(parseApiErrorPayload(text,fallbackMessage||"Supabase wishes gagal."),r.status);
      return text?JSON.parse(text):null;
    }
    async function fetchWishesFromPublicSupabase(){
      var rows=await requestPublicSupabase("?select=id,name,msg,attendance_status,sticker,created_at&order=created_at.desc",null,"Ucapan Supabase belum bisa dimuat.");
      return Array.isArray(rows)?rows.map(mapSupabaseRow):[];
    }
    async function createWishViaApi(formData){
      var r=await fetch(API,{method:"POST",body:formData});
      var text=await r.text();
      if(!r.ok) throw createStatusError(parseApiErrorPayload(text,"Ucapan gagal dikirim."),r.status);
      return text?JSON.parse(text):{};
    }
    async function createWishViaPublicSupabase(payload){
      var rows=await requestPublicSupabase("?select=id,name,msg,attendance_status,sticker,created_at",{
        method:"POST",
        headers:{
          "content-type":"application/json",
          prefer:"return=representation"
        },
        body:JSON.stringify({
          name:payload.name,
          msg:payload.msg,
          attendance_status:payload.attendanceStatus,
          sticker:payload.sticker
        })
      },"Ucapan gagal dikirim ke Supabase.");
      return Array.isArray(rows)&&rows[0]?mapSupabaseRow(rows[0]):null;
    }
    function setAttendance(status){
      var next=status||"hadir";
      if(attendanceInput) attendanceInput.value=next;
      attendanceBtns.forEach(function(btn){
        var active=btn.dataset.attendance===next;
        btn.classList.toggle("is-active",active);
        btn.setAttribute("aria-pressed",active?"true":"false");
      });
    }
    function setStickerPickerOpen(open){
      if(!stickerPicker||!stickerToggle) return;
      var next=!!open;
      stickerPicker.hidden=!next;
      stickerToggle.classList.toggle("is-active",next);
      stickerToggle.setAttribute("aria-expanded",next?"true":"false");
      if(stickerToggleChevron) stickerToggleChevron.textContent=next?"Tutup":"Buka";
    }
    function setSticker(sticker){
      var next=sticker||"";
      if(stickerInput) stickerInput.value=next;
      stickerBtns.forEach(function(btn){
        var active=btn.dataset.sticker===next;
        btn.classList.toggle("is-active",active);
        btn.setAttribute("aria-pressed",active?"true":"false");
      });
      if(stickerPreview){
        stickerPreview.hidden=!next;
        stickerPreview.textContent=next;
      }
      if(stickerToggleText){
        stickerToggleText.textContent=next?"Sticker terpilih":"Pilih sticker";
      }
      if(next) setInvalid(stickerToggle,false);
      maybeClearValidationWarning();
    }
    function renderCard(item,isNew,opts){
      opts=opts||{};
      var isModalCard=!!opts.inModal;
      var c=document.createElement("article"); c.className="wishes-card"+(isNew?" wishes-card--new":"")+(isModalCard?" wishes-card--interactive":"");
      var status=ATTENDANCE_LABELS[item&&item.attendanceStatus]?item.attendanceStatus:"belum_konfirmasi";
      var sticker=item.sticker?'<span class="wishes-card__sticker" aria-hidden="true">'+esc(item.sticker)+'</span>':'';
      var msgClass='wishes-card__msg'+(isModalCard?' wishes-card__msg--clamped':'');
      var hint=isModalCard?'<p class="wishes-card__hint">Ketuk untuk buka detail</p>':'';
      if(isModalCard){
        c.tabIndex=0;
        c.setAttribute("role","button");
        c.setAttribute("aria-haspopup","dialog");
        c.setAttribute("aria-label","Buka ucapan lengkap dari "+(item&&item.name?String(item.name):"tamu"));
        c.dataset.wishIndex=String(typeof opts.index==="number"?opts.index:-1);
      }
      c.innerHTML='<div class="wishes-card__row"><div class="wishes-card__identity">'+sticker+'<p class="wishes-card__name serif">'+esc(item.name)+'</p></div><span class="wishes-card__time">'+esc(item.ts?relTime(item.ts):(item.time||""))+'</span></div><div class="wishes-card__meta"><span class="wishes-card__attendance wishes-card__attendance--'+status+'">'+esc(attendanceLabel(status))+'</span></div><p class="'+msgClass+'">'+esc(item.msg)+'</p>'+hint;
      return c;
    }
    function isDetailOpen(){ return !!(wishesDetail&&wishesDetail.classList.contains("is-open")); }
    function closeDetailModal(restoreFocus){
      if(!isDetailOpen()) return;
      wishesDetail.classList.remove("is-open");
      wishesDetail.setAttribute("aria-hidden","true");
      if(wishesModal) wishesModal.classList.remove("is-detail-open");
      if(restoreFocus!==false&&wishesDetailReturnEl&&wishesDetailReturnEl.focus) wishesDetailReturnEl.focus();
      wishesDetailReturnEl=null;
    }
    function openDetailModal(index,triggerEl){
      var item=wishesListCache[index];
      if(!wishesDetail||!item) return;
      var status=ATTENDANCE_LABELS[item&&item.attendanceStatus]?item.attendanceStatus:"belum_konfirmasi";
      wishesDetailReturnEl=triggerEl||null;
      if(wishesDetailTitle) wishesDetailTitle.textContent=item.name||"Tamu Undangan";
      if(wishesDetailTime) wishesDetailTime.textContent=item.ts?relTime(item.ts):(item.time||"");
      if(wishesDetailAttendance){
        wishesDetailAttendance.className="wishes-card__attendance wishes-card__attendance--"+status;
        wishesDetailAttendance.textContent=attendanceLabel(status);
      }
      if(wishesDetailSticker){
        if(item.sticker){
          wishesDetailSticker.hidden=false;
          wishesDetailSticker.textContent=item.sticker;
        } else {
          wishesDetailSticker.hidden=true;
          wishesDetailSticker.textContent="";
        }
      }
      if(wishesDetailLead) wishesDetailLead.textContent="Doa dan ucapan penuh dari "+(item.name||"tamu undangan")+".";
      if(wishesDetailMessage) wishesDetailMessage.textContent=item.msg||"";
      wishesDetail.classList.add("is-open");
      wishesDetail.setAttribute("aria-hidden","false");
      if(wishesModal) wishesModal.classList.add("is-detail-open");
      requestAnimationFrame(function(){ if(wishesDetailClose) wishesDetailClose.focus(); });
    }
    function isModalOpen(){ return !!(wishesModal&&wishesModal.classList.contains("is-open")); }
    function getTotalPages(){ return Math.max(1,Math.ceil(wishesListCache.length/MODAL_PAGE_SIZE)); }
    function closeModal(restoreFocus){
      if(!isModalOpen()) return;
      closeDetailModal(false);
      wishesModal.classList.remove("is-open");
      wishesModal.setAttribute("aria-hidden","true");
      shell.classList.remove("is-wishes-modal-open");
      if(moreBtn) moreBtn.setAttribute("aria-expanded","false");
      if(restoreFocus!==false&&moreBtn&&!moreBtn.hidden&&moreBtn.focus) moreBtn.focus();
    }
    function renderModalPage(hlFirst){
      if(!wishesModalList) return;
      closeDetailModal(false);
      var totalPages=getTotalPages();
      wishesModalPageIndex=clamp(wishesModalPageIndex,0,totalPages-1);
      wishesModalList.innerHTML="";
      if(!wishesListCache.length){
        wishesModalList.innerHTML='<p class="wishes-modal__empty">Belum ada ucapan yang masuk.</p>';
      } else {
        var start=wishesModalPageIndex*MODAL_PAGE_SIZE;
        var end=start+MODAL_PAGE_SIZE;
        var frag=document.createDocumentFragment();
        wishesListCache.slice(start,end).forEach(function(item,i){
          frag.appendChild(renderCard(item,hlFirst&&start===0&&i===0&&!!item.ts,{inModal:true,index:start+i}));
        });
        wishesModalList.appendChild(frag);
        wishesModalList.scrollTop=0;
      }
      if(wishesModalPageEl){
        wishesModalPageEl.textContent=String(wishesListCache.length?wishesModalPageIndex+1:1).padStart(2,"0")+" / "+String(totalPages).padStart(2,"0");
      }
      if(wishesModalSummary){
        if(!wishesListCache.length){
          wishesModalSummary.textContent="Belum ada ucapan yang masuk.";
        } else {
          var from=wishesModalPageIndex*MODAL_PAGE_SIZE+1;
          var to=Math.min(wishesListCache.length,from+MODAL_PAGE_SIZE-1);
          wishesModalSummary.textContent=wishesListCache.length+" ucapan terkirim · Menampilkan "+from+"-"+to;
        }
      }
      if(wishesModalPrev) wishesModalPrev.disabled=!wishesListCache.length||wishesModalPageIndex===0;
      if(wishesModalNext) wishesModalNext.disabled=!wishesListCache.length||wishesModalPageIndex>=totalPages-1;
    }
    function openModal(){
      if(!wishesModal||!wishesListCache.length) return;
      wishesModalPageIndex=0;
      renderModalPage(false);
      wishesModal.classList.add("is-open");
      wishesModal.setAttribute("aria-hidden","false");
      shell.classList.add("is-wishes-modal-open");
      if(moreBtn) moreBtn.setAttribute("aria-expanded","true");
      requestAnimationFrame(function(){ if(wishesModalClose) wishesModalClose.focus(); });
    }
    function syncMoreButton(){
      if(!moreBtn) return;
      if(wishesListCache.length<=VISIBLE_WISHES_LIMIT){
        moreBtn.hidden=true;
        closeModal(false);
        return;
      }
      moreBtn.hidden=false;
      moreBtn.textContent="Lihat Semua Ucapan";
      moreBtn.setAttribute("aria-haspopup","dialog");
      moreBtn.setAttribute("aria-expanded",isModalOpen()?"true":"false");
    }
    function renderPreview(hlFirst){
      feed.innerHTML="";
      var frag=document.createDocumentFragment();
      wishesListCache.slice(0,VISIBLE_WISHES_LIMIT).forEach(function(item,i){
        frag.appendChild(renderCard(item,hlFirst&&i===0&&!!item.ts));
      });
      feed.appendChild(frag);
      feed.scrollTop=0;
    }
    function renderAll(list,hlFirst){
      wishesListCache=Array.isArray(list)?list.slice():[];
      renderPreview(hlFirst);
      if(totalEl) totalEl.textContent=wishesListCache.length+" ucapan";
      syncMoreButton();
      renderModalPage(hlFirst);
    }
    function setSubmit(dis,txt){ if(!submitBtn) return; submitBtn.disabled=!!dis; submitBtn.textContent=txt||"Kirim Doa"; }
    async function fetchWishes(){
      if(isFilePreview()) throw new Error(FILE_PREVIEW_WARNING);
      if(getPublicSupabaseConfig()){
        try{
          return await fetchWishesFromPublicSupabase();
        }catch(publicErr){
          try{
            return await fetchWishesFromApi();
          }catch(apiErr){
            throw publicErr;
          }
        }
      }
      try{
        return await fetchWishesFromApi();
      }catch(err){
        if(!shouldFallbackToPublicSupabase(err)) throw err;
        return await fetchWishesFromPublicSupabase();
      }
    }
    if(nameInput){
      nameInput.addEventListener("input",function(){
        if(String(nameInput.value||"").trim()) setInvalid(nameInput,false);
        maybeClearValidationWarning();
      });
    }
    if(msgInput&&charCount){
      msgInput.addEventListener("input",function(){ var l=msgInput.value.length; charCount.textContent=l+" / 220"; charCount.style.color=l>200?"rgba(180,60,40,0.7)":""; if(String(msgInput.value||"").trim()) setInvalid(msgInput,false); maybeClearValidationWarning(); });
    }
    attendanceBtns.forEach(function(btn){
      btn.addEventListener("click",function(){ setAttendance(btn.dataset.attendance); });
    });
    if(stickerToggle){
      stickerToggle.addEventListener("click",function(){
        setStickerPickerOpen(stickerPicker?stickerPicker.hidden:false);
      });
    }
    stickerBtns.forEach(function(btn){
      btn.addEventListener("click",function(){
        setSticker(btn.dataset.sticker);
        setStickerPickerOpen(false);
      });
    });
    document.addEventListener("click",function(e){
      var target=e.target instanceof Element?e.target:null;
      if(!target||!stickerPicker||stickerPicker.hidden) return;
      if(target.closest("#wishesStickerToggle")||target.closest("#wishesStickerPicker")) return;
      setStickerPickerOpen(false);
    });
    document.addEventListener("keydown",function(e){
      if(e.key==="Escape"&&stickerPicker&&!stickerPicker.hidden) setStickerPickerOpen(false);
    });
    if(moreBtn){
      moreBtn.addEventListener("click",openModal);
    }
    if(wishesModal){
      wishesModal.addEventListener("click",function(e){
        var target=e.target instanceof Element?e.target:null;
        if(target&&target.closest("[data-wishes-detail-close]")){
          closeDetailModal();
          return;
        }
        var card=target?target.closest(".wishes-card--interactive"):null;
        if(card&&wishesModalList&&wishesModalList.contains(card)){
          var wishIndex=Number(card.dataset.wishIndex);
          if(!Number.isNaN(wishIndex)&&wishIndex>=0) openDetailModal(wishIndex,card);
          return;
        }
        if(target&&target.hasAttribute("data-wishes-modal-close")) closeModal();
      });
      wishesModal.addEventListener("keydown",function(e){
        var target=e.target instanceof Element?e.target:null;
        var card=target?target.closest(".wishes-card--interactive"):null;
        if(!card||!wishesModalList||!wishesModalList.contains(card)) return;
        if(e.key==="Enter"||e.key===" "){
          e.preventDefault();
          var wishIndex=Number(card.dataset.wishIndex);
          if(!Number.isNaN(wishIndex)&&wishIndex>=0) openDetailModal(wishIndex,card);
        }
      });
    }
    if(wishesModalClose){
      wishesModalClose.addEventListener("click",function(){ closeModal(); });
    }
    if(wishesDetailClose){
      wishesDetailClose.addEventListener("click",function(){ closeDetailModal(); });
    }
    if(wishesModalPrev){
      wishesModalPrev.addEventListener("click",function(){
        if(wishesModalPageIndex<=0) return;
        wishesModalPageIndex-=1;
        renderModalPage(false);
      });
    }
    if(wishesModalNext){
      wishesModalNext.addEventListener("click",function(){
        if(wishesModalPageIndex>=getTotalPages()-1) return;
        wishesModalPageIndex+=1;
        renderModalPage(false);
      });
    }
    document.addEventListener("keydown",function(e){
      if(!isModalOpen()) return;
      if(isDetailOpen()){
        if(e.key==="Escape"){
          e.preventDefault();
          closeDetailModal();
        }
        return;
      }
      if(e.key==="Escape"){
        e.preventDefault();
        closeModal();
        return;
      }
      if((e.key==="ArrowRight"||e.key==="PageDown")&&wishesModalPageIndex<getTotalPages()-1){
        e.preventDefault();
        wishesModalPageIndex+=1;
        renderModalPage(false);
        return;
      }
      if((e.key==="ArrowLeft"||e.key==="PageUp")&&wishesModalPageIndex>0){
        e.preventDefault();
        wishesModalPageIndex-=1;
        renderModalPage(false);
      }
    });
    setAttendance(attendanceInput&&attendanceInput.value||"hadir");
    setSticker(stickerInput&&stickerInput.value||"");
    if(submitBtn){
      submitBtn.addEventListener("click",async function(){
        if(submitting) return;
        var name=(nameInput&&nameInput.value||"").trim(), msg=(msgInput&&msgInput.value||"").trim();
        var attendanceStatus=(attendanceInput&&attendanceInput.value||"hadir").trim();
        var sticker=(stickerInput&&stickerInput.value||"").trim();
        var missing=[];
        clearInvalidStates();
        if(isFilePreview()){
          showWarning(FILE_PREVIEW_WARNING,"server");
          return;
        }
        if(!name){ missing.push("Nama"); setInvalid(nameInput,true); }
        if(!sticker){ missing.push("Sticker"); setInvalid(stickerToggle,true); setStickerPickerOpen(true); }
        if(!msg){ missing.push("Ucapan"); setInvalid(msgInput,true); }
        if(missing.length){
          showWarning(buildMissingMessage(missing),"validation");
          if(!name&&nameInput) nameInput.focus();
          else if(!sticker&&stickerToggle) stickerToggle.focus();
          else if(!msg&&msgInput) msgInput.focus();
          return;
        }
        hideWarning();
        var wishPayload={ name:name, msg:msg, attendanceStatus:attendanceStatus, sticker:sticker };
        var fd=new FormData(); fd.append("name",name); fd.append("msg",msg); fd.append("attendanceStatus",attendanceStatus); fd.append("sticker",sticker);
        submitting=true; setSubmit(true,"Mengirim...");
        try{
          if(getPublicSupabaseConfig()){
            try{
              await createWishViaPublicSupabase(wishPayload);
            }catch(publicErr){
              try{
                await createWishViaApi(fd);
              }catch(apiErr){
                throw publicErr;
              }
            }
          } else {
            try{
              await createWishViaApi(fd);
            }catch(err){
              if(!shouldFallbackToPublicSupabase(err)) throw err;
              await createWishViaPublicSupabase(wishPayload);
            }
          }
          var list=await fetchWishes(); renderAll(list,true);
          if(nameInput) nameInput.value=""; if(msgInput) msgInput.value="";
          if(charCount) charCount.textContent="0 / 220";
          hideWarning();
          clearInvalidStates();
          setAttendance("hadir"); setSticker(""); setStickerPickerOpen(false);
          setSubmit(true,"✓ Terkirim");
          setTimeout(function(){ setSubmit(false,"Kirim Doa"); },2200);
          setTimeout(function(){
            document.querySelectorAll(".wishes-card--new").forEach(function(card){ card.classList.remove("wishes-card--new"); });
          },4000);
        }catch(err){ showWarning(resolveRequestMessage(err,"Ucapan gagal dikirim."),"server"); setSubmit(false,"Kirim Doa"); }
        finally{ submitting=false; }
      });
    }
    fetchWishes().then(function(l){ hideWarning("server"); renderAll(l,false); }).catch(function(err){ renderAll([],false); showWarning(resolveRequestMessage(err,"Ucapan belum bisa dimuat."),"server"); });
  })();

  // ─── Gallery ───
  (function initGallery(){
    var track=document.getElementById("galleryTrack");
    var pages=track?Array.from(track.querySelectorAll(".gallery-page")):[];
    var TOTAL=pages.length; if(!TOTAL) return;
    var prevBtn=document.getElementById("galleryPrev"), nextBtn=document.getElementById("galleryNext");
    var pageNumEl=document.getElementById("galleryPageNum"), dotsEl=document.getElementById("galleryDots");
    var swipeHint=document.getElementById("gallerySwipeHint");
    var cur=0, hintHidden=false;

    if(dotsEl){
      var df=document.createDocumentFragment();
      for(var i=0;i<TOTAL;i++){
        var d=document.createElement("button"); d.className="gallery-dot"+(i===0?" is-active":""); d.setAttribute("aria-label","Foto "+(i+1)); d.dataset.galleryIndex=String(i);
        df.appendChild(d);
      }
      dotsEl.appendChild(df);
      dotsEl.addEventListener("click",function(e){
        var dot=e.target instanceof Element?e.target.closest(".gallery-dot"):null;
        var idx=dot?Number(dot.dataset.galleryIndex):NaN;
        if(!dot||!dotsEl.contains(dot)||Number.isNaN(idx)) return;
        goTo(idx);
      });
    }
    var dotBtns=dotsEl?Array.from(dotsEl.querySelectorAll(".gallery-dot")):[];

    function goTo(idx){
      cur=clamp(idx,0,TOTAL-1);
      if(track) track.style.transform="translateX("+(-cur*100)+"%)";
      dotBtns.forEach(function(d,i){ d.classList.toggle("is-active",i===cur); });
      if(pageNumEl) pageNumEl.textContent=String(cur+1).padStart(2,"0");
      if(prevBtn) prevBtn.disabled=cur===0;
      if(nextBtn) nextBtn.disabled=cur===TOTAL-1;
      if(!hintHidden&&swipeHint){ hintHidden=true; swipeHint.classList.add("is-hidden"); }
    }

    if(prevBtn) prevBtn.addEventListener("click",function(){ goTo(cur-1); });
    if(nextBtn) nextBtn.addEventListener("click",function(){ goTo(cur+1); });

    var gp=document.getElementById("galleryPages"); if(!gp) return;
    var txs=0,tys=0,dragging=false,dragPage=0;
    var DRAG_LIMIT=60, SWIPE_TRIGGER=38, VERTICAL_CANCEL=14, HORIZONTAL_START=8;
    function getDragOffset(dx){
      var width=gp.offsetWidth||1;
      var drag=(dx/width)*100;
      return Math.abs(drag)>DRAG_LIMIT?Math.sign(drag)*DRAG_LIMIT:drag;
    }
    function renderDrag(dx){
      if(!track) return;
      var off=-dragPage*100;
      track.style.transform="translateX(calc("+off+"% + "+getDragOffset(dx).toFixed(2)+"%))";
    }
    function settleDrag(dx){
      if(dx<-SWIPE_TRIGGER&&cur<TOTAL-1) goTo(cur+1);
      else if(dx>SWIPE_TRIGGER&&cur>0) goTo(cur-1);
      else goTo(cur);
    }

    gp.addEventListener("touchstart",function(e){ txs=e.touches[0].clientX; tys=e.touches[0].clientY; dragPage=cur; dragging=false; if(track) track.classList.remove("is-dragging"); },{passive:true});
    gp.addEventListener("touchmove",function(e){
      var dx=e.touches[0].clientX-txs, dy=e.touches[0].clientY-tys;
      if(!dragging&&Math.abs(dy)>VERTICAL_CANCEL&&Math.abs(dy)>Math.abs(dx)) return;
      if(Math.abs(dx)>HORIZONTAL_START){ dragging=true; e.stopPropagation(); }
      if(!dragging||!track) return;
      track.classList.add("is-dragging");
      renderDrag(dx);
    },{passive:true});
    gp.addEventListener("touchend",function(e){
      if(!dragging) return; dragging=false; if(track) track.classList.remove("is-dragging");
      settleDrag(e.changedTouches[0].clientX-txs);
    },{passive:true});

    var msx=0, mdown=false;
    gp.addEventListener("mousedown",function(e){ mdown=true; msx=e.clientX; dragPage=cur; if(track) track.classList.add("is-dragging"); e.preventDefault(); });
    window.addEventListener("mousemove",function(e){
      if(!mdown||!track) return;
      renderDrag(e.clientX-msx);
    });
    window.addEventListener("mouseup",function(e){
      if(!mdown) return; mdown=false; if(track) track.classList.remove("is-dragging");
      settleDrag(e.clientX-msx);
    });

    document.addEventListener("keydown",function(e){
      if(e.key==="Escape"&&isLightboxOpen()){ e.preventDefault(); closeLightbox(); return; }
      if(activePanel!==panelGallery) return;
      if(e.key==="ArrowRight"||e.key==="ArrowDown"){ e.preventDefault(); goTo(cur+1); }
      if(e.key==="ArrowLeft"||e.key==="ArrowUp"){ e.preventDefault(); goTo(cur-1); }
    });

    goTo(clamp(previewGalleryPage,0,TOTAL-1));
  })();

  // ─── Countdown ───
  (function(){
    var TARGET=new Date("2026-05-10T00:00:00+07:00").getTime();
    var elD=document.getElementById("cdDays"), elH=document.getElementById("cdHours");
    var elM=document.getElementById("cdMinutes"), elS=document.getElementById("cdSeconds");
    var rD=document.getElementById("cdRingDays"), rH=document.getElementById("cdRingHours");
    var rM=document.getElementById("cdRingMinutes"), rS=document.getElementById("cdRingSeconds");
    if(!elD) return;

    function setVal(el,val){
      var p=String(val).padStart(2,"0"); if(el.textContent===p) return;
      el.textContent=p;
      if(!motionQuery.matches){ el.classList.remove("ticking"); void el.offsetWidth; el.classList.add("ticking"); }
    }
    function setRing(ring,val,max){
      if(!ring||!max) return;
      ring.style.setProperty("--progress",(clamp(val/max,0,1)*360).toFixed(2)+"deg");
    }
    function tick(){
      var diff=Math.max(0,TARGET-Date.now());
      var d=Math.floor(diff/86400000), h=Math.floor((diff%86400000)/3600000);
      var m=Math.floor((diff%3600000)/60000), s=Math.floor((diff%60000)/1000);
      setVal(elD,d); setVal(elH,h); setVal(elM,m); setVal(elS,s);
      setRing(rD,Math.min(d,30),30); setRing(rH,h,24); setRing(rM,m,60); setRing(rS,s,60);
    }
    tick();
    setInterval(tick,1000);
  })();
