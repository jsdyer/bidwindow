// Preserve links shared before this view had its own page.
function openSavedView() {
  if (location.hash === '#us-opportunities') location.replace('./us-opportunities/');
}
openSavedView();
window.addEventListener('hashchange', openSavedView);
