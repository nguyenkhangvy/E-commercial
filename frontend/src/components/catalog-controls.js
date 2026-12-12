const designMenuGroups = {
  'Laptop, PC, Tablet': ['Laptop học tập', 'Laptop gaming', 'PC văn phòng', 'PC gaming', 'Máy tính bảng học tập', 'Máy tính bảng đồ họa'],
  'Phụ kiện': ['Chuột', 'Bàn phím', 'Tai nghe', 'Cáp, sạc', 'Giá đỡ']
};

function designCategoryLabel(name) {
  return catalogCategoryLabel(categoryName(name));
}

function catalogCategoryLabel(name) {
  return name === 'Cáp, sạc' ? 'Hub & cáp' : name.replace(/^Máy tính bảng /, 'Tablet ');
}

function rememberCatalogOverlay(element, key, value) {
  const [path, search] = location.hash.split('?');
  if (path !== '#catalog' || !element.closest('#catalog')) return;
  const params = new URLSearchParams(search);
  if (value) params.set(key, value);
  else params.delete(key);
  const target = path + (params.size ? '?' + params : '');
  if (target !== location.hash) history.replaceState(history.state, '', target);
}

function designCategoryMenu(groups = designMenuGroups, onSelect) {
  const menu = designElement('details', 'design-menu');
  const summary = designElement('summary', '', 'Danh mục sản phẩm');
  const panel = designElement('div', 'design-menu-panel');
  const backdrop = designElement('div', 'design-menu-backdrop');
  backdrop.onclick = () => { menu.open = false; };
  function categoryButton(label, categoryName) {
    const button = designElement('button', '', label);
    button.type = 'button';
    button.dataset.menuCategory = categoryName;
    button.onclick = () => {
      menu.open = false;
      if (onSelect) return onSelect(categoryName);
      const isComputer = designMenuGroups['Laptop, PC, Tablet'].includes(categoryName);
      category = isComputer || categoryName === 'Chuột' ? '' : categoryName;
      catalogQuery = isComputer ? designCategoryLabel(categoryName) : '';
      brand = '';
      byId('sort').value = 'new';
      byId('prices').querySelector('[value=""]').checked = true;
      if (categoryName) openCatalog();
      else openCatalog('all', new URLSearchParams({selection: 'featured'}));
    };
    return button;
  }
  for (const [label, categories] of Object.entries(groups)) {
    const group = designElement('details', 'design-submenu');
    group.dataset.menuGroup = label === 'Phụ kiện' ? 'accessories' : 'computers';
    const trigger = designElement('summary', '', (label === 'Phụ kiện' ? 'Phụ kiện máy tính' : label) + '　›');
    let pointerType;
    trigger.onpointerdown = event => { pointerType = event.pointerType; };
    trigger.onclick = event => {
      if (event.detail && pointerType === 'mouse' && group.open) event.preventDefault();
    };
    group.ontoggle = () => {
      if (group.open) {
        for (const sibling of panel.querySelectorAll('details[open]')) {
          if (sibling !== group) sibling.open = false;
        }
      }
      rememberCatalogOverlay(menu, 'menu', menu.open ? panel.querySelector('details[open]')?.dataset.menuGroup || 'open' : '');
    };
    group.append(trigger);
    const options = designElement('div', 'design-submenu-options');
    const columns = label === 'Laptop, PC, Tablet'
      ? ['Laptop', 'PC', 'Tablet'].map(heading => [heading, categories.filter(name => catalogCategoryLabel(name).startsWith(heading + ' '))])
      : label === 'Phụ kiện'
        ? [['Chuột & bàn phím', categories.filter(name => ['Chuột', 'Bàn phím'].includes(name))],
          ['Âm thanh', categories.filter(name => name === 'Tai nghe')],
          ['Kết nối & góc học tập', categories.filter(name => !['Chuột', 'Bàn phím', 'Tai nghe'].includes(name))]]
        : [[label, categories]];
    for (const [heading, names] of columns) {
      const column = designElement('div', 'design-menu-column');
      column.append(designElement('strong', '', heading),
        ...names.map(name => categoryButton(onSelect ? catalogCategoryLabel(name) : designCategoryLabel(name), name)));
      options.append(column);
    }
    group.append(options);
    group.onpointerenter = event => {
      if (event.pointerType === 'mouse') {
        for (const sibling of panel.querySelectorAll('details')) sibling.open = sibling === group;
      }
    };
    panel.append(group);
  }
  panel.append(categoryButton('Tất cả sản phẩm', ''));
  menu.append(summary, backdrop, panel);
  menu.onpointerenter = event => { if (event.pointerType === 'mouse') menu.open = true; };
  menu.onpointerleave = event => {
    if (event.pointerType === 'mouse' && !menu.contains(document.activeElement)) menu.open = false;
  };
  // A hover-open menu must stay open when its trigger is clicked.
  let pointerType;
  summary.onpointerdown = event => { pointerType = event.pointerType; };
  summary.onclick = event => { if (event.detail && pointerType === 'mouse' && menu.open) event.preventDefault(); };
  menu.ontoggle = () => {
    if (menu.open && !onSelect) {
      for (const button of panel.querySelectorAll('[data-menu-category]')) {
        const name = button.dataset.menuCategory;
        if (!name) continue;
        button.hidden = disabledListingCategories.has(name);
        button.textContent = designCategoryLabel(name);
      }
    } else if (!menu.open) {
      for (const group of panel.querySelectorAll('details[open]')) group.open = false;
    }
    rememberCatalogOverlay(menu, 'menu', menu.open ? panel.querySelector('details[open]')?.dataset.menuGroup || 'open' : '');
  };
  menu.onfocusout = event => { if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false; };
  menu.onkeydown = event => { if (event.key === 'Escape') { menu.open = false; summary.focus(); } };
  return menu;
}

function desktopHomeFilters() {
  const form = designElement('form', 'desktop-home-filters');
  form.setAttribute('aria-label', 'Bộ lọc sản phẩm');
  const fields = [
    ['category', 'Danh mục', 'Tất cả', []],
    ['shop', 'Cửa hàng', 'Tất cả', []],
    ['brand', 'Thương hiệu', 'Tất cả', []],
    ['price', 'Khoảng giá', 'Mọi mức giá', Array.from(byId('prices').querySelectorAll('input'))
      .filter(input => input.value).map(input => [input.value, input.closest('label').textContent.trim()])],
    ['stock', 'Tồn kho', 'Tất cả', [['available', 'Còn hàng'], ['sold-out', 'Hết hàng']]],
    ['rating', 'Điểm sao', 'Tất cả', [['4', 'Từ 4 sao'], ['3', 'Từ 3 sao']]],
    ['sort', 'Sắp xếp', 'Mới nhất → Giá tăng dần', Array.from(byId('sort').options)
      .filter(option => option.value !== 'recent-low')
      .map(option => [option.value, option.text])]
  ];
  for (const [name, title, placeholder, options] of fields) {
    const label = designElement('label', '', title);
    const select = designElement('select');
    select.name = name;
    select.append(new Option(placeholder, ''), ...options.map(([value, text]) => new Option(text, value)));
    label.append(select);
    form.append(label);
  }
  const apply = designElement('button', 'design-action primary', 'Áp dụng bộ lọc');
  apply.type = 'submit';
  const reset = designElement('button', 'design-action', 'Đặt lại');
  reset.type = 'reset';
  form.append(apply, reset);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const params = new URLSearchParams({scope: 'all'});
    for (const [key, value] of new FormData(form)) if (value) params.set(key, value);
    if (!params.has('sort')) params.set('sort', 'recent-low');
    location.hash = '#catalog?' + params;
  });
  return form;
}

