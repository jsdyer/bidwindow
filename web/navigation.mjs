// Without JavaScript, the views and section links remain ordinary visible links.
const header=document.querySelector('body > header');
const views=document.querySelector('.tool-views');
if(header && views){
  const tabs=document.createElement('div');
  tabs.id='other-views';
  tabs.append(...views.children);
  const picker=document.createElement('button');
  picker.type='button';
  picker.id='pick-view';
  picker.textContent=tabs.querySelector('[aria-current]').textContent;
  picker.setAttribute('aria-label',picker.textContent+' · Switch view');
  picker.setAttribute('aria-controls',tabs.id);
  const toggle=expanded=>{
    picker.setAttribute('aria-expanded',String(expanded));
    views.classList.toggle('choosing',expanded);
  };
  toggle(false);
  const more=document.createElement('details');
  const trigger=document.createElement('summary');
  trigger.textContent='On this page';
  more.append(trigger,header.querySelector('nav'));
  views.append(header.querySelector('.brand'),picker,tabs,more);
  header.remove();
  picker.onclick=()=>toggle(!views.classList.contains('choosing'));
  document.addEventListener('click',e=>{
    if(!trigger.contains(e.target))more.open=false;
    if(!picker.contains(e.target))toggle(false);
  });
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    if(more.open){more.open=false;trigger.focus();}
    if(views.classList.contains('choosing')){toggle(false);picker.focus();}
  });
  views.addEventListener('focusout',e=>{
    if(e.relatedTarget && !views.contains(e.relatedTarget)){
      toggle(false);more.open=false;
    }
  });
  trigger.onfocus=()=>toggle(false);
}
// Keep the catalogue's code revision beside the other source notes so a code
// update is not mistaken for the date of the CanadaBuys file.
window.addEventListener('load',()=>{
  const note=document.querySelector('.lead cc-notice');
  const sample=document.querySelector('.source-sample');
  if(note && sample)sample.append(note);
});
