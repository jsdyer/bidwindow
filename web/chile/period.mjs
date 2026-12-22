// Both lists run from newest to oldest. Step only through published options.
export function periodStepper(select) {
  const previous = select.previousElementSibling;
  const next = select.nextElementSibling;
  function step(offset) {
    select.selectedIndex += offset;
    select.dispatchEvent(new Event('change', {bubbles:true}));
    if ((offset > 0 ? previous : next).disabled) select.focus({preventScroll:true});
  }
  previous.onclick = () => step(1);
  next.onclick = () => step(-1);
  return () => {
    previous.disabled = select.selectedIndex === select.options.length - 1;
    next.disabled = select.selectedIndex === 0;
  };
}
