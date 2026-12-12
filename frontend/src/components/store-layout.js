function initStorefrontLayout() {
  document.documentElement.classList.add('design-preview');
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = 'shop-ui.css';
  document.head.append(stylesheet);
  const nav = designElement('header', 'design-header');
  nav.innerHTML = `<a href="#san-pham" class="design-brand">UniGear</a>
    <a class="mobile-store-cart design-action" href="#gio-hang">Giỏ</a>
    <form role="search"><label class="visually-hidden" for="design-search">Tìm sản phẩm</label><input id="design-search" type="search" placeholder="Tên, loại hoặc cửa hàng…"></form>
    <nav aria-label="Mua sắm"><a href="#san-pham">Khám phá</a><a href="#don-hang">Đơn hàng</a>
      <a href="#vi-demo">Ví UniGear</a><a href="#gio-hang">Giỏ hàng</a>
      <a href="#tai-khoan">Hồ sơ</a><a href="#tin-nhan">Tin nhắn</a></nav>`;
  header.before(nav);
  const mobileNav = designElement('nav', 'mobile-store-nav');
  mobileNav.setAttribute('aria-label', 'Mua sắm');
  mobileNav.append(storeLink('Khám phá', '#catalog'), storeLink('Đơn hàng', '#don-hang'), storeLink('Ví', '#vi-demo'));
  byId('main-content').after(mobileNav);
  const detail = designElement('section', 'design-detail-page');
  detail.id = 'design-detail';
  detail.hidden = true;
  byId('main-content').append(detail);
  nav.querySelector('form').onsubmit = event => {
    event.preventDefault();
    searchInput.value = byId('design-search').value;
    searchForm.requestSubmit();
  };
  const wallet = designElement('section', 'design-detail-page');
  wallet.id = 'design-wallet';
  wallet.hidden = true;
  byId('main-content').append(wallet);
  initStorePages(nav);
  const home = designElement('section', 'design-home');
  home.innerHTML = '<div class="design-home-heading"><h1><span>Được sinh viên yêu thích</span><span class="desktop-home-title">Sản phẩm dành cho bạn</span></h1><p class="home-featured-description">Giá dễ tiếp cận • Loại sản phẩm rõ ràng • Thanh toán bằng ví UniGear</p><p class="desktop-home-description">Mua nhiều shop • Thanh toán bằng ví UniGear</p></div><div class="design-grid"></div>';
  home.prepend(designCategoryMenu());
  const categories = designElement('nav', 'desktop-home-categories');
  categories.setAttribute('aria-label', 'Danh mục sản phẩm');
  const all = storeLink('Tất cả', '#san-pham', 'design-action primary');
  all.setAttribute('aria-current', 'page');
  categories.append(all);
  for (const name of ['Chuột', 'Bàn phím', 'Tai nghe', 'Cáp, sạc', 'Giá đỡ']) {
    const path = '#catalog?' + new URLSearchParams({category: name});
    const link = storeLink(designCategoryLabel(name), path);
    link.dataset.homeCategory = name;
    categories.append(link);
  }
  home.prepend(categories);
  categories.after(desktopHomeFilters());
  byId('san-pham').prepend(home);
  byId('catalog').prepend(designCategoryMenu());
  const sort = byId('sort');
  sort.add(new Option('Mới nhất → Giá tăng dần', 'recent-low'));
  const sortMenu = designElement('details', 'catalog-sort-menu');
  const sortSummary = designElement('summary');
  sortSummary.id = 'catalog-sort-label';
  const sortOptions = designElement('div', 'catalog-sort-options');
  for (const value of ['high', 'low', 'new', 'views']) {
    const label = [...sort.options].find(option => option.value === value).text;
    const button = storeButton(label, () => {
      sort.value = value;
      sort.dispatchEvent(new Event('change'));
      sortMenu.open = false;
      sortSummary.focus();
    });
    button.value = value;
    sortOptions.append(button);
  }
  sortMenu.append(sortSummary, sortOptions);
  sortMenu.addEventListener('toggle', () => rememberCatalogOverlay(sortMenu, 'sortMenu', sortMenu.open ? '1' : ''));
  sortMenu.addEventListener('keydown', event => {
    if (event.key === 'Escape' && sortMenu.open) {
      sortMenu.open = false;
      sortSummary.focus();
      return;
    }
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    sortMenu.open = true;
    const choices = Array.from(sortOptions.querySelectorAll('button'));
    const current = choices.indexOf(document.activeElement);
    const next = event.key === 'ArrowDown' ? current + 1 : current < 0 ? choices.length - 1 : current - 1;
    choices[(next + choices.length) % choices.length]?.focus();
  });
  sortMenu.addEventListener('focusout', event => {
    if (event.relatedTarget && !sortMenu.contains(event.relatedTarget)) sortMenu.open = false;
  });
  document.addEventListener('pointerdown', event => {
    if (sortMenu.open && !sortMenu.contains(event.target)) sortMenu.open = false;
  });
  const sortLabel = sort.closest('label');
  sortLabel.hidden = true;
  sortLabel.after(sortMenu);
  byId('filter-panel').hidden = true;
  byId('filter-toggle').setAttribute('aria-expanded', 'false');
  byId('filter-toggle').textContent = 'Hiện bộ lọc';
  byId('orders-title').textContent = 'Đơn hàng của tôi';
  const count = designElement('span', 'design-order-count');
  count.id = 'design-order-count';
  byId('orders-title').after(count);
}

