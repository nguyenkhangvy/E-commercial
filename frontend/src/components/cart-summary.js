function renderDesignBag(lines, rows) {
  const heading = document.createElement('tr');
  for (const text of ['Sản phẩm', 'Shop', 'Đơn giá × SL', 'Thành tiền']) {
    const cell = designElement('th', '', text);
    cell.scope = 'col';
    heading.append(cell);
  }
  const table = designElement('table', 'design-bag-table');
  table.createTHead().append(heading);
  const shopLines = new Map();
  lines.forEach(([[id]], index) => {
    const shop = shopForProduct(id);
    if (!shopLines.has(shop)) shopLines.set(shop, []);
    shopLines.get(shop).push(index);
  });
  const bodies = new Map();
  for (const index of [...shopLines.values()].flat()) {
    const [[id, variant], quantity, key] = lines[index];
    const source = rows[index];
    const shop = shopForProduct(id);
    const firstInShop = !bodies.has(shop);
    if (firstInShop) bodies.set(shop, table.createTBody());
    const row = bodies.get(shop).insertRow();
    row.dataset.bagIndex = index;
    const info = designElement('div', 'design-bag-product');
    const name = designElement('div');
    const variantLabel = designElement('small', '', variant || products[id][1]);
    if (variant) variantLabel.prepend(designElement('span', 'mobile-bag-variant-label', 'Loại: '));
    name.append(designElement('strong', '', products[id][0]), variantLabel,
      source.querySelector('[data-bag-action="remove"]'));
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.checked = !uncheckedCartLines.has(key);
    check.setAttribute('aria-label', 'Chọn ' + cartItemName(id, variant));
    check.onchange = () => {
      if (check.checked) uncheckedCartLines.delete(key);
      else uncheckedCartLines.add(key);
      saveDemoState();
      renderCart();
      bagItems.querySelector(`[data-bag-index="${index}"] .design-bag-product input`)?.focus();
    };
    info.append(check, source.querySelector('.bag-photo'), name);
    row.insertCell().append(info);
    const shopCell = row.insertCell();
    shopCell.className = 'bag-shop-cell';
    shopCell.append(designElement('span', '', shop));
    if (firstInShop) {
      const keys = shopLines.get(shop).map(lineIndex => lines[lineIndex][2]);
      const selected = keys.filter(key => !uncheckedCartLines.has(key)).length;
      const label = designElement('label', 'mobile-bag-shop');
      const toggle = designElement('input');
      toggle.type = 'checkbox';
      toggle.checked = selected === keys.length;
      toggle.indeterminate = selected > 0 && selected < keys.length;
      toggle.onchange = () => {
        for (const key of keys) {
          if (toggle.checked) uncheckedCartLines.delete(key);
          else uncheckedCartLines.add(key);
        }
        saveDemoState();
        renderCart();
        bagItems.querySelector(`[data-bag-index="${index}"] .mobile-bag-shop input`)?.focus();
      };
      label.append(toggle, shop);
      shopCell.append(label);
    }
    const quantityCell = row.insertCell();
    const unitPrice = money(productPrice(id, variant));
    const quantityControl = source.querySelector('.bag-quantity');
    const quantitySelect = quantityControl.querySelector('select');
    quantitySelect.id = 'bag-line-quantity-' + index;
    const quantityLabel = designElement('label', 'mobile-bag-quantity-label', 'Số lượng');
    quantityLabel.htmlFor = quantitySelect.id;
    quantityCell.append(designElement('small', 'desktop-bag-price', unitPrice + ' / sản phẩm'),
      designElement('small', 'mobile-bag-price', unitPrice + ' × ' + quantity),
      quantityLabel, quantityControl, source.querySelector('.bag-stock'));
    const total = row.insertCell();
    total.append(designElement('span', 'mobile-bag-total-label', 'Thành tiền: '), money(productPrice(id, variant) * quantity));
  }
  bagItems.replaceChildren(table);
  byId('bag-title').textContent = 'Giỏ hàng của bạn';
  byId('bag-delivery').textContent = lines.length + ' loại sản phẩm';
  byId('bag-summary-title').textContent = 'Tóm tắt sản phẩm đã chọn';
  if (!byId('bag-selection-actions')) {
    const actions = designElement('div','store-actions');
    actions.id = 'bag-selection-actions';
    actions.append(storeLink('Tiếp tục mua sắm', '#catalog'), storeButton('Xóa sản phẩm đã chọn', async () => {
      const selected = selectedCartLines();
      const buyer = demoIdentity();
      const sourcePage = location.hash;
      const dialog = byId('bag-remove-dialog');
      if (!selected.length || dialog.open) return;
      const shops = [...new Set(selected.map(([[id]]) => shopForProduct(id)))];
      const names = selected.map(([[id, variant], quantity]) => cartItemName(id, variant) + ' × ' + quantity);
      byId('bag-remove-summary').textContent = selected.length + ' dòng • ' + shops.join(' và ');
      byId('bag-remove-message').textContent = names.join(', ') + ' sẽ được bỏ khỏi giỏ. ' +
        (selected.length < cartLines().length ? 'Sản phẩm chưa chọn vẫn giữ nguyên. ' : '') +
        'Thao tác này không ảnh hưởng tồn kho hoặc ví.';
      dialog.querySelector('[value="confirm"]').textContent = `Xóa ${selected.length} dòng đã chọn`;
      openStoreRemoval(dialog, sourcePage === '#gio-hang');
      await new Promise(resolve => dialog.addEventListener('close', resolve, {once: true}));
      if (dialog.returnValue !== 'confirm' || buyer !== demoIdentity() || location.hash !== sourcePage) return;
      let removed = 0;
      for (const [, , key] of selected) {
        if (uncheckedCartLines.has(key)) continue;
        if (cartItems.delete(key)) removed++;
      }
      if (!removed) return;
      saveDemoState();
      renderCart();
      byId('bag-title').focus({preventScroll: true});
      byId('bag-status').textContent = 'Đã cập nhật giỏ hàng.';
      if (location.hash === '#gio-hang') {
        const remaining = cartLines();
        showStoreRemovalResult('Đã cập nhật giỏ hàng',
          `Đã xóa ${removed} dòng được chọn. ${remaining.length ? 'Sản phẩm còn lại vẫn trong giỏ.' : 'Giỏ hàng hiện đang trống.'}`,
          ['Sản phẩm', 'Shop', 'Đơn giá × SL', 'Thành tiền'],
          remaining.map(([[id, variant], quantity]) => [
            cartItemName(id, variant), shopForProduct(id), money(productPrice(id, variant)) + ' × ' + quantity,
            money(productPrice(id, variant) * quantity)
          ]),
          [storeLink('Tiếp tục mua sắm', '#catalog', 'design-action primary'),
            storeButton('Xem giỏ hàng', () => closeStoreRemovalResult('bag-title'))]);
      }
    }));
    byId('bag-checkout-bottom').after(actions);
  }
  byId('bag-selection-actions').querySelector('button').disabled = !selectedCartLines().length;
  const selected = selectedCartLines();
  const units = selected.reduce((sum, [, qty]) => sum + qty, 0);
  const shops = new Set(selected.map(([[id]]) => shopForProduct(id)));
  const selectedSummary = byId('bag-mobile-selection');
  selectedSummary.textContent = `${shops.size} shop • ${units} sản phẩm được chọn`;
  selectedSummary.hidden = false;
  byId('bag-checkout-bottom').replaceChildren(
    designElement('span', 'desktop-bag-checkout-label', `Thanh toán (${units} sản phẩm)`),
    designElement('span', 'mobile-bag-checkout-label', 'Tiếp tục thanh toán'));
}

