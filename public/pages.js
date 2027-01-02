// Opened with a remote or keyboard, so its centre button or Enter goes straight back. Otherwise nothing starts selected.
if (location.hash === '#chosen') {
  document.querySelector('.back').focus({ focusVisible: true });
  for (const link of document.querySelectorAll('.page')) link.hash = 'chosen';
}
