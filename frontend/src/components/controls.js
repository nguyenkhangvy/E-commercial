function storeLink(label, url, style = 'design-action') {
  const link = designElement('a', style, label);
  link.href = url;
  return link;
}

function storeButton(label, action, style = 'design-action') {
  const button = designElement('button', style, label);
  button.type = 'button';
  button.onclick = action;
  return button;
}

function openStoreRemoval(dialog, inline, host = byId('main-content')) {
  dialog.returnValue = '';
  if (!inline) {
    dialog.showModal();
    return;
  }
  const trigger = document.activeElement;
  if (host.matches('.workspace-content')) host.querySelector(':scope > header').after(dialog);
  else host.prepend(dialog);
  dialog.classList.add('store-removal-page');
  const cancel = () => dialog.close('cancel');
  const escape = event => {
    if (event.key === 'Escape') cancel();
  };
  window.addEventListener('hashchange', cancel);
  dialog.addEventListener('keydown', escape);
  dialog.addEventListener('close', () => {
    window.removeEventListener('hashchange', cancel);
    dialog.removeEventListener('keydown', escape);
    dialog.classList.remove('store-removal-page');
    if (dialog.returnValue !== 'confirm' && trigger?.isConnected) trigger.focus({preventScroll: true});
  }, {once: true});
  dialog.show();
  dialog.querySelector('h2').focus();
  window.scrollTo(0, 0);
}

function showStoreRemovalResult(title, message, columns, rows, actions) {
  const page = byId('store-removal-result');
  const heading = designElement('h1', '', title);
  heading.id = 'store-removal-result-title';
  heading.tabIndex = -1;
  const notice = designElement('p', 'removal-success-note', message);
  notice.setAttribute('role', 'status');
  const footer = designElement('div', 'store-actions');
  footer.append(...actions);
  page.replaceChildren(heading, notice);
  if (rows.length) {
    const wrapper = designElement('div', 'admin-shop-table');
    const table = document.createElement('table');
    const header = table.createTHead().insertRow();
    for (const label of columns) {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = label;
      header.append(cell);
    }
    const body = table.createTBody();
    for (const values of rows) {
      const row = body.insertRow();
      for (const value of values) row.insertCell().textContent = value;
    }
    wrapper.append(table);
    page.append(wrapper);
  }
  page.append(footer);
  page.hidden = false;
  heading.focus();
  window.scrollTo(0, 0);
}

function closeStoreRemovalResult(target) {
  byId('store-removal-result').hidden = true;
  byId(target)?.focus({preventScroll: true});
}

async function confirmCatalogDisable(title, description, confirmLabel = 'Vô hiệu hóa', reason) {
  const dialog = byId('catalog-disable-dialog');
  if (dialog.open) return false;
  const field = dialog.querySelector('[name="reason"]');
  const needsReason = typeof reason === 'string';
  field.required = needsReason;
  field.value = reason || '';
  byId('catalog-disable-information').hidden = !needsReason;
  byId('catalog-disable-title').textContent = title;
  byId('catalog-disable-description').textContent = description;
  dialog.querySelector('[value="confirm"]').textContent = confirmLabel;
  const workspace = document.activeElement?.closest('.workspace-content');
  const sourcePage = location.hash;
  openStoreRemoval(dialog, needsReason && storeLayout && Boolean(workspace), workspace);
  await new Promise(resolve => dialog.addEventListener('close', resolve, {once: true}));
  if (dialog.returnValue !== 'confirm' || location.hash !== sourcePage) return false;
  return needsReason ? field.value.trim() : true;
}

