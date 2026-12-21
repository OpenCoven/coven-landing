const root = document.documentElement;
const theme = document.querySelector('.theme');
const appearance = theme.querySelector('select');
const systemLight = matchMedia('(prefers-color-scheme: light)');
appearance.value = root.dataset.themePref || 'system';
function updateTheme() {
  const pref = appearance.value;
  const dark = pref === 'system' ? !systemLight.matches : pref === 'dark';
  root.dataset.themePref = pref;
  root.dataset.theme = dark ? 'dark' : 'light';
  theme.title = 'Appearance · ' + appearance.selectedOptions[0].textContent;
  theme.querySelector('use').setAttribute('href', '#' + (pref === 'light' ? 'sun' : pref === 'dark' ? 'moon' : 'system'));
  const day = document.querySelector('[data-day]');
  if (day) day.media = dark ? 'not all' : 'all';
  theme.hidden = false;
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--paper').trim();
}
appearance.addEventListener('change', () => {
  try { localStorage.setItem('theme', appearance.value); } catch {}
  updateTheme();
});
systemLight.addEventListener('change', updateTheme);
updateTheme();

const menu = document.querySelector('[data-nav-menu]');
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.open) {
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});
document.addEventListener('click', event => {
  if (!menu.contains(event.target) || event.target.closest('a')) menu.open = false;
});
menu.addEventListener('focusout', event => {
  if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
});

// Native dialogs add focus containment and Escape, while the HTML anchors
// still reach each sheet if scripting is unavailable.
function makeDialog(id, trigger) {
  const sheet = document.getElementById(id);
  const dialog = document.createElement('dialog');
  if (typeof dialog.showModal !== 'function') return null;
  dialog.className = 'dialog';
  dialog.setAttribute('aria-labelledby', sheet.getAttribute('aria-labelledby'));
  document.body.append(dialog);
  dialog.append(sheet);
  const open = () => {
    dialog.showModal();
    if (id === 'get') placePicker(dialog, trigger);
    sheet.querySelector('.dismiss').focus({ preventScroll: true });
  };
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open();
  });
  sheet.querySelector('.dismiss').addEventListener('click', event => {
    event.preventDefault();
    dialog.close();
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (location.hash === '#' + id) history.replaceState(null, '', location.pathname + location.search);
    trigger.focus({ preventScroll: true });
  });
  const deepLink = () => {
    if (location.hash === '#' + id && !dialog.open) open();
  };
  window.addEventListener('hashchange', deepLink);
  deepLink();
  return dialog;
}

function placePicker(dialog, trigger) {
  const box = trigger.closest('.download-group').getBoundingClientRect();
  const gap = 10;
  const below = innerHeight - box.bottom - 2 * gap;
  const above = box.top - 2 * gap;
  const up = above > below && below < dialog.scrollHeight;
  const space = up ? above : below;
  // On short screens use the centered sheet instead of a clipped menu.
  if (space < 260) {
    dialog.removeAttribute('style');
    return;
  }
  dialog.style.margin = '0';
  dialog.style.maxHeight = space + 'px';
  dialog.style.left = Math.max(gap, Math.min(box.left, innerWidth - dialog.offsetWidth - gap)) + 'px';
  dialog.style.top = (up ? box.top - gap - dialog.offsetHeight : box.bottom + gap) + 'px';
}

const platform = navigator.platform || navigator.userAgentData?.platform || '';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
if (document.querySelector('.home')) {
  const copy = document.querySelector('.copy');
  const status = document.querySelector('.copy-status');
  const command = document.querySelector('#install');
  let copyTimer;
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    let success = false;
    try {
      await navigator.clipboard.writeText(command.textContent);
      success = true;
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(command);
      selection?.removeAllRanges();
      selection?.addRange(range);
      try { success = document.execCommand('copy'); } catch {}
      if (success) selection?.removeAllRanges();
    }
    status.textContent = success ? 'Copied' : 'Select and copy manually';
    if (success) copy.querySelector('use').setAttribute('href', '#check');
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      status.textContent = '';
      copy.querySelector('use').setAttribute('href', '#copy-icon');
    }, success ? 1900 : 4200);
  });

  const primary = document.querySelector('[data-get]');
  const picker = document.querySelector('.picker');
  const platforms = document.querySelector('.platforms');
  const ua = navigator.userAgent;
  const mobile = /iPhone|iPad|iPod|Android|CrOS/i.test(ua) ||
    (/Mac/i.test(platform) && navigator.maxTouchPoints > 1);
  const mac = !mobile && /Mac/i.test(platform);
  const x64 = /x86_64|x64|amd64|Win64/i.test(platform + ' ' + ua);
  const unsupported = /arm|aarch|i[3-6]86|Win32; x86/i.test(platform + ' ' + ua);
  let selected = null;
  if (!mobile && !unsupported && x64) {
    if (/Win/i.test(platform)) selected = 'win-x64';
    if (/Linux/i.test(platform)) selected = 'linux-amd64';
  }
  // MacIntel is also reported by Apple silicon browsers. Ask rather than infer.
  const trigger = selected ? picker : primary;
  const dialog = makeDialog('get', trigger);
  if (dialog) {
    if (selected) {
      const link = platforms.querySelector('[data-art="' + selected + '"]');
      platforms.prepend(link);
      link.classList.add('suggested');
      primary.setAttribute('href', link.getAttribute('href'));
      primary.querySelector('span').textContent = selected === 'win-x64' ? 'Download for Windows' : 'Download for Linux';
      picker.hidden = false;
    } else {
      if (mac) primary.querySelector('span').textContent = 'Download for macOS';
      primary.insertAdjacentHTML('beforeend', picker.innerHTML);
    }
    window.addEventListener('resize', () => {
      if (dialog.open) placePicker(dialog, trigger);
    });
  }

  // Native scrolling, with the final group aligned to the end of the rail.
  const gallery = document.querySelector('.runtime-gallery');
  const rail = gallery.querySelector('.runtimes');
  const controls = gallery.querySelector('.gallery-controls');
  const tools = Array.from(rail.children);
  gallery.setAttribute('role','group');
  gallery.setAttribute('aria-label','Integrations');
  gallery.setAttribute('aria-roledescription','carousel');
  gallery.classList.add('enhanced');
  controls.hidden = false;
  // Repeat only the visible edge. Keep one accessible link per integration.
  for(const item of tools.slice(0,4)){
    const clone=item.cloneNode(true);
    clone.tabIndex=-1;
    clone.setAttribute('aria-hidden','true');
    rail.append(clone);
  }
  const toggle=controls.querySelector('.playback');
  const statusText=controls.querySelector('.gallery-status');
  const count=tools.length;
  let pos=0,width=0,velocity=0,target=null,pointer=null,hover=false;
  let paused=reduced.matches,frame=0,last=0,hold=0,suppress=false;
  const wrap=x=>((x%count)+count)%count;
  function paint(){
    if(width) rail.scrollLeft=wrap(pos)*width;
  }
  function wake(){
    if(!frame&&!document.hidden&&width&&!pointer) frame=requestAnimationFrame(tick);
  }
  function tick(now){
    frame=0;
    const dt=Math.min(.05,(now-last)/1000);
    last=now;
    if(pointer||!width||document.hidden)return;
    if(target!==null){
      pos+=(target-pos)*(1-Math.exp(-12*dt));
      if(Math.abs(target-pos)<.001){pos=target;target=null;}
    }else if(Math.abs(velocity)>.035){
      pos+=velocity*dt;
      velocity*=Math.exp(-4.6*dt);
      if(Math.abs(velocity)<=.035){target=Math.round(pos);velocity=0;}
    }else{
      if(paused||hover||(gallery.querySelector(':focus-visible') && !toggle.matches(':focus-visible'))||now<hold){
        if(now<hold&&!paused&&!hover)wake();
        return;
      }
      pos+=dt*.19*Math.min(1,(now-hold)/850);
    }
    paint();wake();
  }
  function resumeAfter(ms=650){hold=performance.now()+ms;wake();}
  function setPaused(value){
    paused=value;
    velocity=0;target=null;
    toggle.setAttribute('aria-label',paused?'Play carousel':'Pause carousel');
    toggle.querySelector('path').setAttribute('d',paused?'M7 4l12 8-12 8Z':'M8 5v14M16 5v14');
    if(!paused)resumeAfter(0);
  }
  toggle.addEventListener('click',()=>{
    setPaused(!paused);
    if(!paused && !toggle.matches(':focus-visible')) toggle.blur();
  });
  reduced.addEventListener('change',()=>setPaused(reduced.matches));
  setPaused(paused);
  new ResizeObserver(()=>{
    width=tools[0].getBoundingClientRect().width;
    paint();wake();
  }).observe(rail);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeAfter();});
  gallery.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')hover=true;});
  gallery.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){hover=false;resumeAfter();}});
  gallery.addEventListener('focusout',()=>resumeAfter());
  rail.addEventListener('dragstart',e=>e.preventDefault());
  rail.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||!width)return;
    suppress=false;
    velocity=0;target=null;
    pointer={id:e.pointerId,x:e.clientX,time:e.timeStamp,drag:false};
  });
  window.addEventListener('pointermove',e=>{
    if(pointer?.id!==e.pointerId)return;
    const dx=pointer.x-e.clientX;
    if(!pointer.drag){
      if(Math.abs(dx)<6)return;
      pointer.drag=true;suppress=true;
      rail.setPointerCapture(e.pointerId);
      rail.classList.add('dragging');
    }
    const speed=dx/width*1000/Math.max(8,e.timeStamp-pointer.time);
    velocity=Math.max(-7,Math.min(7,.62*velocity+.38*speed));
    pos+=dx/width;
    pointer.x=e.clientX;pointer.time=e.timeStamp;
    paint();
  });
  function release(e){
    if(pointer?.id!==e.pointerId)return;
    if(pointer.drag){
      if(e.timeStamp-pointer.time>90||e.type==='pointercancel'||reduced.matches)velocity=0;
      if(reduced.matches){pos=Math.round(pos);paint();}
      else if(Math.abs(velocity)<=.035)target=Math.round(pos);
      rail.classList.remove('dragging');
      setTimeout(()=>{suppress=false;},0);
    }
    pointer=null;resumeAfter(2400);
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,release);
  rail.addEventListener('click',e=>{if(suppress&&e.detail){e.preventDefault();e.stopPropagation();}},true);
  function moveTo(index){
    velocity=0;
    if(reduced.matches){pos=index;target=null;paint();}
    else target=index;
    statusText.textContent=tools[wrap(index)].querySelector('span').textContent;
    resumeAfter(2600);
  }
  controls.querySelectorAll('button:not(.playback)').forEach((button,i)=>{
    button.addEventListener('click',()=>moveTo(Math.round(target??pos)+(i?1:-1)));
  });
  rail.addEventListener('focusin',e=>{
    if(!e.target.matches(':focus-visible'))return;
    const index=tools.indexOf(e.target);
    if(index<0)return;
    velocity=0;target=null;pos=index;paint();
  });
  rail.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    const index=e.key==='Home'?0:e.key==='End'?count-1:wrap(tools.indexOf(e.target)+(e.key==='ArrowLeft'?-1:1));
    tools[index].focus({preventScroll:true});
  });
  resumeAfter(1600);
}
if (document.querySelector("#board")) {
  const reviewLink = document.querySelector('[data-review]');
  const review = makeDialog('review', reviewLink);
  // This example only changes the current document. It never sends a decision.
  if (review) {
    review.querySelector('.buttons').hidden = false;
    const choices = review.querySelectorAll('[data-choice]');
    choices.forEach(button => button.addEventListener('click', () => {
      const next = button.dataset.choice;
      const pending = next === 'Pending review';
      document.querySelectorAll('.decision').forEach(label => { label.textContent = next; });
      reviewLink.textContent = pending ? 'Review change' : 'View decision';
      choices.forEach(choice => {
        choice.hidden = (choice.dataset.choice === 'Pending review') === pending;
      });
      review.querySelector(".buttons button:not([hidden])").focus();
      review.querySelector(".notice").setAttribute("role","status");
      rise(review.querySelector(".notice"));
    }));
  }

  let direction = 1;
  function rise(el, delay = 0) {
    el.getAnimations().forEach(animation => animation.cancel());
    if (!reduced.matches) el.animate([{opacity:0,transform:'translateY(' + direction * 6 + 'px)'},{opacity:1,transform:'none'}],
      {duration:320,delay,fill:'backwards',easing:'cubic-bezier(.2,.7,.2,1)'});
  }
  document.querySelector('.journey').hidden = false;
  const steps = [...document.querySelectorAll('.journey button')];
  const example = document.querySelector('#outcomes');
  const advance = example.querySelector('#advance');
  const note = example.querySelector('.stage-note');
  const labels = [
    ['hexi/ui','sage/docs'], ['Claim active','Claim refused'], ['Proposed','No edits']
  ];
  const track = document.querySelector('.embedded');
  const deck = document.querySelector('.home main');
  let current;
  function goTo(index) {
    if (track) {
      const stop = track.querySelectorAll('.stops i')[index];
      deck.scrollTop = track.offsetTop + stop.offsetTop;
    }
    showStage(index);
  }
  function showStage(index) {
    if (current === index) return;
    direction = index < current ? -1 : 1;
    const forward = index === current + 1;
    current = index;
    steps.forEach((step,i)=>{
      if(i===index) step.setAttribute('aria-current','step');
      else step.removeAttribute('aria-current');
      step.classList.toggle('past',i<index);
    });
    document.querySelector('.track i').style.transform='scaleX('+(index/2)+')';
    document.querySelectorAll('.proof .ref').forEach((link,i)=>link.hidden=i!==index);
    example.querySelector('.example-tag').textContent='Demo · '+(index+1)+' of 3';
    const scene=example.querySelector('.scene');
    scene.textContent = [
      'Two worktrees. One open issue.',
      'Hexi claims the issue first.',
      'You decide whether to accept the fix.'
    ][index];
    rise(scene);
    example.dataset.stage = index;
    const owner = example.querySelector('.owner');
    owner.textContent = index ? 'Claimed by Hexi' : 'Unclaimed';
    if (index === 1) rise(owner, forward ? 130 : 0);

    // Hold the issue and portraits in place while the evidence changes.
    const events = example.querySelectorAll('.event');
    events[2].querySelector('kbd:last-child').textContent = /Mac|iPhone|iPad/.test(platform) ? '⌘ + Enter' : 'Ctrl + Enter';
    events.forEach((event, i) => { event.hidden = i !== index; });
    rise(events[index], forward ? 240 : 0);
    if (index === 2) rise(events[index].querySelector('kbd:last-child'), forward ? 350 : 100);
    example.querySelectorAll('.result').forEach((result,i) => {
      const symbol = index === 0 ? 'branch' : index === 1 ? ['check','close'][i] : ['file','folder'][i];
      result.querySelector('use').setAttribute('href','#'+symbol);
      const value = document.createElement(index ? 'span' : 'code');
      value.textContent = labels[index][i];
      result.lastChild.replaceWith(value);
      // The first claim lands before the duplicate is refused.
      const delay = forward && index === 1 ? i * 160 : 0;
      rise(result, delay);
      const path = result.querySelector('i');
      path.getAnimations().forEach(animation => animation.cancel());
      path.style.transformOrigin = index === 1 && i === 1 ? 'right' : 'left';
      if (!reduced.matches && forward) {
        const refused = index === 1 && i === 1;
        path.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' },
          { transform: refused ? 'scaleX(.3)' : 'scaleX(1)' }],
          { duration: 340, delay, fill: 'backwards', easing: 'ease-out' });
      }
    });
    note.hidden = advance.hidden = index === 2;
    reviewLink.hidden = reviewLink.previousElementSibling.hidden = index !== 2;
    note.textContent = ['No owner yet','One active claim',''][index];
    advance.textContent = ['Try both claims →','See Hexi’s fix →',''][index];
    rise(note, forward ? 260 : 0);
  }
  steps.forEach((step,i) => step.addEventListener('click',event=>{
    event.preventDefault();
    goTo(i);
  }));
  advance.addEventListener('click',()=>{
    goTo(current+1);
    if (current === 2) reviewLink.focus({preventScroll:true});
  });
  showStage(0);
  function followHash() {
    if (['#review', '#outcomes'].includes(location.hash)) goTo(2);
    if (track && location.hash === '#board') goTo(0);
    if (track && location.hash === '#top') deck.scrollTop = 0;
  }
  window.addEventListener('hashchange', followHash);
  if (track) {
    const stops = [...track.querySelectorAll('.stops i')];
    const board = document.querySelector('#board');
    const meter = document.createElement('div');
    meter.className = 'deck-meter';
    meter.setAttribute('role', 'progressbar');
    meter.setAttribute('aria-label', 'Page progress');
    meter.setAttribute('aria-valuemin', '1');
    meter.setAttribute('aria-valuemax', '4');
    const names = ['Overview', 'Worktrees', 'Claims', 'Review'];
    const marks = names.map(() => meter.appendChild(document.createElement('i')));
    document.querySelector('.masthead').append(meter);
    let page = -1;
    function updateProgress() {
      const offset = deck.scrollTop - track.offsetTop;
      const index = offset < -deck.clientHeight / 2 ? 0 :
        Math.min(3, 1 + Math.max(0, Math.round(offset / Math.max(1, stops[0].offsetHeight))));
      if (index === page) return;
      page = index;
      meter.setAttribute('aria-valuenow', String(index + 1));
      meter.setAttribute('aria-valuetext', names[index] + ', ' + (index + 1) + ' of 4');
      marks.forEach((mark, i) => mark.classList.toggle('here', index === i));
      if (index) showStage(index - 1);
    }
    track.classList.add('active');
    function sizeDeck() {
      const size = Math.max(deck.clientHeight, board.offsetHeight);
      const previous = stops[0].offsetHeight;
      const anchored = page > 0 && Math.abs(deck.scrollTop - track.offsetTop - (page - 1) * previous) < 3;
      track.style.setProperty('--slide', size + 'px');
      track.style.setProperty('--pin', (deck.clientHeight - size) + 'px');
      if (anchored && previous !== size) deck.scrollTop = track.offsetTop + (page - 1) * size;
    }
    sizeDeck();
    updateProgress();
    const observer = new ResizeObserver(sizeDeck);
    observer.observe(deck);
    observer.observe(board);
    // A wheel notch can be much smaller than a slide. For a full page gesture,
    // advance exactly one stop even when the prior snap is still settling.
    let lastGesture = -Infinity;
    deck.addEventListener('wheel', event => {
      if (event.ctrlKey || !event.cancelable || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      const dy = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? deck.clientHeight : 1);
      if (Math.abs(dy) < deck.clientHeight * .65 || board.offsetHeight > deck.clientHeight + 1) return;
      const next = deck.scrollTop < track.offsetTop / 2 ? -1 : current;
      const destination = Math.min(2, Math.max(-1, next + Math.sign(dy)));
      event.preventDefault();
      if (event.timeStamp - lastGesture < 350 && !reduced.matches) return;
      lastGesture = event.timeStamp;
      deck.scrollTo({
        top: destination < 0 ? 0 : track.offsetTop + stops[destination].offsetTop,
        behavior: reduced.matches ? 'instant' : 'smooth',
      });
    }, {passive:false});
    deck.addEventListener('scroll', updateProgress, {passive:true});
    document.querySelector('.scroll-cue').addEventListener('click', event => {
      event.preventDefault();
      deck.scrollTo({top:track.offsetTop,behavior:reduced.matches?'instant':'smooth'});
      steps[0].focus({preventScroll:true});
    });
    document.querySelector('.back-top').addEventListener('click', event => {
      event.preventDefault();
      deck.scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'});
      document.querySelector('[data-get]').focus({preventScroll:true});
    });
  }
  followHash();
  if (review) {
    const trial = review.querySelector('.try');
    trial.hidden = false;
    const keys = [...trial.querySelectorAll('button')];
    if(!/Mac|iPhone|iPad/.test(platform)) keys[1].querySelector('kbd').textContent='Ctrl';
    function preview(index) {
      keys.forEach((key,i)=>key.setAttribute('aria-pressed',String(i===index)));
      const output = trial.querySelector('output');
      output.textContent = index ? 'Send message' : 'New line';
      rise(output);
    }
    keys.forEach((key,i)=>key.addEventListener('click',()=>preview(i)));
    trial.addEventListener('keydown',event=>{
      if(event.key==='Enter' && (event.metaKey || event.ctrlKey)){
        event.preventDefault();
        preview(1);
      }
    });
    preview(0);
    review.querySelector('.notice').setAttribute('role','status');
  }
}
