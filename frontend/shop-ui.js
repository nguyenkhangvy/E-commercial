function formatStoreDateTime(value, timeZone) {
  const date = new Date(value);
  return date.toLocaleString('vi-VN', {
    day: 'numeric', month: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone,
  });
}

const storeUrl = new URL(location.href);
if (storeUrl.searchParams.get('design') === 'figma') {
  storeUrl.searchParams.delete('design');
  location.replace(storeUrl.href);
}
const storeLayout = storeUrl.searchParams.get('view') !== 'classic';
const featuredDesignProducts = [
  {id: 8, name: 'Chuột Uni M1', category: 'Chuột', price: 100000, shop: 'TechNest', image: 'mouse', stars: '4.8', ratings: 128, views: 1280},
  {id: 6, name: 'Bàn phím K68', category: 'Bàn phím', price: 450000, shop: 'CampusGear', image: 'keyboard', stars: '4.9', ratings: 86, views: 870},
  {id: 7, name: 'Tai nghe Study Pro', category: 'Tai nghe', price: 320000, shop: 'TechNest', image: 'headphones', stars: '4.7', ratings: 64, views: 2150},
  {id: 9, name: 'Giá đỡ laptop Fold', category: 'Giá đỡ', price: 100000, shop: 'CampusGear', image: 'stand', stars: '4.8', ratings: 92, views: 460},
];
const discoveryMouseProducts = [
  {name: 'Chuột Silent S2', category: 'Chuột', price: 150000, shop: 'TechNest', image: 'mouse', stars: '4.7', views: 2150},
  {name: 'Chuột Ergo E3', category: 'Chuột', price: 280000, shop: 'CampusGear', image: 'mouse', stars: '4.6', views: 460}
];
const studentComputerProducts = [
  ['Laptop học tập', 'Laptop học tập', 'laptop', 12_990_000],
  ['Laptop gaming', 'Laptop gaming', 'laptop', 24_990_000],
  ['PC văn phòng', 'PC văn phòng', 'pc', 7_990_000],
  ['PC gaming', 'PC gaming', 'pc', 18_990_000],
  ['Tablet học tập', 'Máy tính bảng học tập', 'tablet', 6_490_000],
  ['Tablet đồ họa', 'Máy tính bảng đồ họa', 'tablet', 14_990_000]
].flatMap(([label, category, image, startingPrice]) =>
  ['Air', 'Pro', 'Plus', 'Max'].map((model, index) => ({
    name: label + ' ' + model, category, image, type: image, student: true,
    price: startingPrice + index * 1_500_000,
    shop: index % 2 ? 'CampusGear' : 'TechNest',
    stars: ['4.8', '4.9', '4.7', '4.6'][index],
    views: [1280, 870, 2150, 460][index]
  })));
const additionalDesignProducts = [...discoveryMouseProducts, ...studentComputerProducts,
  {name: 'Hub USB-C 5 in 1', category: 'Cáp, sạc', image: 'hub', price: 260000,
    shop: 'CampusGear', stars: '4.8', views: 1280, student: true}];

function designProduct(id) {
  return featuredDesignProducts.find(product => product.id === id) ||
    additionalDesignProducts.find(product => product.id === id);
}

function designPhoto(id) {
  const item = designProduct(id);
  return item ? 'assets/figma/' + item.image + '.svg' : '';
}

function designElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createDesignCard(id, featured, {variant = '', discovery = false, cardViews, cardStars, sold = 0} = {}) {
  const [name, , , type, views] = products[id];
  const item = designProduct(id);
  const variantDetails = listings[id].variantDetails?.get(variant);
  const displayName = variantDetails?.color ? name + ' • ' + variantDetails.color : name;
  const card = designElement('article', 'design-card');
  const picture = designElement('div', 'design-picture');
  const uploadedPhoto = variantDetails?.photoFile ? URL.createObjectURL(variantDetails.photoFile) : '';
  const photo = uploadedPhoto || (variantDetails?.image
    ? 'assets/figma/' + variantDetails.image + '.svg'
    : listings[id].photo);
  if (photo) {
    const img = document.createElement('img');
    if (uploadedPhoto) {
      const release = () => URL.revokeObjectURL(uploadedPhoto);
      img.addEventListener('load', release, {once: true});
      img.addEventListener('error', release, {once: true});
    }
    img.src = photo;
    img.alt = '';
    picture.append(img);
  } else {
    picture.append(designElement('span', 'device ' + type));
  }
  const {price, from} = catalogPrice(id);
  const current = location.hash;
  const params = new URLSearchParams();
  if (featured) params.set('from', '#san-pham');
  else if (current.split('?')[0] === '#catalog' || current.startsWith('#cua-hang/')) params.set('from', current);
  if (variant) params.set('variant', variant);
  const detailPath = '#san-pham-' + id + (params.size ? '?' + params : '');
  const button = storeLink('Xem sản phẩm', detailPath);
  button.setAttribute('aria-label', 'Xem ' + displayName);
  const stats = featured && item ? item.stars + ' • ' + item.ratings + ' đánh giá' :
    (item ? '★ ' + (cardStars ?? item.stars) + '　·　' : '') + (cardViews ?? views) + ' lượt xem';
  const tag = designElement('span', 'design-shop', discovery ? 'Dành cho sinh viên' : shopForProduct(id));
  if (featured) {
    tag.replaceChildren(designElement('span', 'home-shop-label', shopForProduct(id)),
      designElement('span', 'home-wide-label', 'Dành cho sinh viên'));
  }
  card.append(picture, tag,
    designElement('h2', '', displayName), designElement('strong', 'design-price',
      variant ? money(productPrice(id, variant)) : (from && !item ? 'Từ ' : '') + money(price)),
    designElement('small', '', stats), button);
  if (featured && item) {
    const statsLine = card.querySelector('small');
    statsLine.replaceChildren(designElement('span', 'home-standard-stats', stats),
      designElement('span', 'home-wide-stats', '★ ' + catalogRating(id).toFixed(1) + ' · Đã bán ' + sold));
  }
  if (discovery || !featured) {
    const variants = (listings[id].variants || []).filter(name => validVariant(id, name));
    const cartVariant = variant || (variants.length === 1 ? variants[0] : '');
    if (cartVariant || variants.length === 0) {
      const stock = productStock(id, cartVariant);
      const remaining = Math.max(0, stock - cartQuantity(id, cartVariant));
      const mobileDetails = [shopForProduct(id), cartVariant && cartVariant.replace(' • ', ' / '),
        stock > 0 ? 'Còn ' + stock : 'Tạm hết hàng'].filter(Boolean).join(' • ');
      const feedback = designElement('small', 'mobile-add-feedback');
      feedback.setAttribute('role', 'status');
      const add = designElement('button', 'design-action primary mobile-add-cart', stock < 1 ? 'Tạm hết hàng' :
        remaining < 1 ? 'Đã thêm tối đa' : 'Thêm vào giỏ');
      add.type = 'button';
      if (remaining > 0) add.setAttribute('aria-label', 'Thêm ' + displayName + ' vào giỏ');
      add.disabled = remaining < 1;
      add.addEventListener('click', () => {
        if (!addCartUnit(id, cartVariant)) {
          feedback.textContent = 'Sản phẩm không còn đủ hàng hoặc đang ngừng bán.';
          return;
        }
        saveDemoState();
        location.hash = 'gio-hang';
      });
      card.append(designElement('small', 'mobile-card-stock', mobileDetails), add, feedback);
    }
  }
  return card;
}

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

function renderDesignProducts(matches, studentGroupLabel = '') {
  if (location.hash.split('?')[0] === '#catalog') updateCatalogFilterLabel();
  const home = document.querySelector('.design-home .design-grid');
  if (!home) return;
  for (const link of document.querySelectorAll('.desktop-home-categories [data-home-category]')) {
    const name = link.dataset.homeCategory;
    link.hidden = disabledListingCategories.has(name);
    link.textContent = designCategoryLabel(name);
  }
  const filters = document.querySelector('.desktop-home-filters');
  if (filters) {
    const published = products.map((product, id) => [product, id]).filter(([, id]) => isPublished(id));
    for (const [field, values] of [
      ['category', published.map(([product]) => product[1])],
      ['shop', published.map(([, id]) => shopForProduct(id))],
      ['brand', published.map(([product]) => product[5])]
    ]) {
      const select = filters.elements[field];
      const value = select.value;
      const names = [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
      select.replaceChildren(new Option('Tất cả', ''), ...names.map(name =>
        new Option(field === 'category' ? designCategoryLabel(name) : name, name)));
      select.value = names.includes(value) ? value : '';
    }
  }
  const featured = featuredDesignProducts.map(item => item.id).filter(isPublished);
  const sold = new Map();
  for (const order of purchasedOrders.values()) {
    if (order.stage === 5) continue;
    for (const [id, quantity] of order.items) sold.set(id, (sold.get(id) || 0) + quantity);
  }
  home.replaceChildren(...featured.map(id => createDesignCard(id, true, {sold: sold.get(id)})));
  const ids = matches.map(match => match.id);

  const sort = byId('sort');
  const label = byId('catalog-sort-label');
  if (label) {
    label.textContent = 'Sắp xếp: ' + sort.selectedOptions[0].text + '　⌄';
    for (const choice of label.parentElement.querySelectorAll('button')) {
      choice.setAttribute('aria-pressed', String(choice.value === sort.value));
    }
  }
  const [path, search] = location.hash.split('?');
  const params = new URLSearchParams(search);
  const appliedPrice = params.has('price');
  const otherFilters = ['shop', 'stock', 'rating', 'min', 'max'].some(name => params.has(name));
  const allProducts = params.get('scope') === 'all' && !catalogQuery && !category && !brand && !appliedPrice && !otherFilters;
  const discovery = path === '#catalog' && !allProducts && !catalogQuery && !category && !brand && !appliedPrice && !otherFilters;
  const featuredIds = [8, ...discoveryMouseProducts.map(product => product.id)].filter(id => ids.includes(id));
  const featuredOnly = allProducts && params.get('selection') === 'featured';
  const resultIds = featuredOnly
    ? (sort.value === 'new' ? featured.filter(id => ids.includes(id)) : ids.filter(id => featured.includes(id)))
    : ids;
  const discoveryResults = discovery ? discoveryCards(featuredIds, sort.value) : [];
  const studentCards = Boolean(studentGroupLabel || category || featuredOnly);
  const cards = discoveryResults.length ? discoveryResults : resultIds.map(id =>
    createDesignCard(id, false, {discovery: studentCards}));
  const labelText = category ? designCategoryLabel(category) : '';
  byId('count').textContent = studentGroupLabel
    ? ids.length + ' sản phẩm • ' + studentGroupLabel
    : labelText && !catalogQuery && !appliedPrice
    ? 'Sản phẩm thuộc danh mục ' + labelText + ' • Lọc và sắp xếp theo nhu cầu'
    : allProducts ? 'Sắp xếp theo giá, thời gian đăng hoặc lượt xem'
      : discovery ? cards.length + ' sản phẩm • Tìm theo tên, mô tả, mã loại và shop' : ids.length + ' sản phẩm';
  const results = byId('products');
  results.replaceChildren(...cards);
  if (params.get('from') === 'cart') {
    results.append(storeLink('Quay lại giỏ hàng', '#gio-hang', 'design-action catalog-back-to-cart'));
  }
  if (!cards.length) {
    byId('catalog-title').textContent = 'Không tìm thấy sản phẩm';
    byId('count').textContent = 'Không có kết quả phù hợp với từ khóa và bộ lọc hiện tại.';
    const empty = designElement('section', 'catalog-empty-state');
    const actions = designElement('div', 'store-actions');
    const reset = new URLSearchParams(params);
    const hasFilters = ['category', 'brand', 'shop', 'price', 'stock', 'rating', 'min', 'max', 'selection']
      .some(key => reset.has(key));
    for (const key of [...reset.keys()]) {
      if (key !== 'scope' && key !== 'from' && !(key === 'q' && hasFilters)) reset.delete(key);
    }
    actions.append(storeLink('Xóa bộ lọc', '#catalog' + (reset.size ? '?' + reset : ''), 'design-action primary'),
      storeLink('Về trang chủ', '#san-pham'));
    empty.append(designElement('p', 'remove-confirmation-note', 'Thử bỏ bớt bộ lọc hoặc dùng từ khóa ngắn hơn. Gợi ý: chuột, bàn phím, tai nghe.'), actions);
    results.append(empty);
  }
}

function discoveryCards(ids, sort) {
  const entries = ids.flatMap(id => {
    const variants = id === 8
      ? ['Đen • USB-A', 'Trắng • USB-A'].filter(variant => validVariant(id, variant))
      : [];
    return (variants.length ? variants : ['']).map(variant => {
      const white = variant === 'Trắng • USB-A';
      return {id, variant, cardViews: white ? 870 : products[id][4], cardStars: white ? '4.9' : undefined,
        price: variant ? productPrice(id, variant) : catalogPrice(id).price};
    });
  });
  if (sort === 'high') entries.sort((a, b) => b.price - a.price);
  if (sort === 'low') entries.sort((a, b) => a.price - b.price);
  if (sort === 'views') entries.sort((a, b) => b.cardViews - a.cardViews);
  return entries.map(({id, variant, cardViews, cardStars}) =>
    createDesignCard(id, false, {variant, discovery: true, cardViews, cardStars}));
}

function renderDesignOrder([id, shop, product, units, status, refundAmount]) {
  const complaintOrder = status === 4
    ? [...claimDetails].find(([, claim]) => claim.claimId === id)?.[0] || sampleComplaintOrders.get(id)
    : null;
  const purchase = purchasedOrders.get(complaintOrder || id);
  const sample = sampleOrderDisplay.get(complaintOrder || id);
  const [name, group, price, type] = orderProductSnapshots.get(id);
  const purchasedVariant = purchase?.itemVariants?.[0];
  const suffix = purchasedVariant ? ' · ' + purchasedVariant : '';
  const productName = suffix && name.endsWith(suffix) ? name.slice(0, -suffix.length) : name;
  const card = designElement('article', 'design-order');
  if (status === 4) card.classList.add('design-order-complaint');
  const heading = designElement('header');
  const state = designElement('span', 'design-state', buyerOrderStatusLabel(id, status));
  state.dataset.status = status;
  if (status === 4 && claimDecisions.has(id)) {
    state.dataset.status = claimStatusLabel(id) === 'Đã từ chối' ? '5' : '3';
  }
  const date = checkoutPayments.find(p => !p.refund && p.ids.includes(id))?.at;
  heading.append(designElement('strong', '', shop),
    designElement('small', '', complaintOrder ? complaintOrder + ' • ' + id : id), state);
  if (date) heading.insertBefore(designElement('small', '', new Date(date).toLocaleDateString('vi-VN')), state);
  const line = designElement('div', 'design-order-line');
  const thumb = designElement('div', 'design-order-thumb');
  const defaultImage = listings[product]?.photo;
  const orderThumb = sample && (product === 8 ? 'mouse-order' : product === 9 ? 'stand-order' : '');
  const image = purchase?.photoFile ? URL.createObjectURL(purchase.photoFile) : purchase?.photoAsset ||
    (orderThumb ? 'assets/figma/' + orderThumb + '.svg' : defaultImage);
  if (purchase?.photoFile) orderListPhotoUrls.push(image);
  if (image) {
    const img = document.createElement('img'); img.src = image; img.alt = ''; thumb.append(img);
  } else thumb.append(designElement('span', 'device ' + type));
  const description = designElement('div', 'design-order-info');
  const variant = purchasedVariant || sample?.variant || group;
  description.append(designElement('strong', '', productName), designElement('small', '', variant),
    designElement('small', '', 'Số lượng: ' + units));
  line.append(thumb, description, designElement('b', '', money(purchase?.unitPrices?.[0] ?? price)));
  const foot = designElement('footer');
  const fee = purchase?.shippingFee ?? sample?.shippingFee;
  const total = purchase?.total ?? price * units + (fee || 0);
  const caption = status === 4 ? 'Yêu cầu hoàn: ' : status === 5 ? 'Giá trị đơn đã hủy: ' : 'Tổng thanh toán: ';
  const button = designElement('button', 'design-action primary', status === 4 ? 'Xem yêu cầu' : 'Xem chi tiết');
  button.type = 'button'; button.dataset.order = id;
  button.setAttribute('aria-label', button.textContent + ' ' + id);
  if (status !== 4 && fee != null) {
    const received = status === 3 && (purchase?.receivedAt || sample?.receivedAt);
    const text = received ? 'Đã nhận ngày ' + new Date(received).toLocaleDateString('vi-VN', {timeZone: 'Asia/Ho_Chi_Minh'}) :
      'Đã thanh toán qua ví';
    foot.append(designElement('small', '', text + ' • Phí giao ' + money(fee)));
  }
  foot.append(designElement('strong', '', caption + money(status === 4 ? refundAmount : total)), button);
  card.append(heading, line);
  if (purchase?.items.length > 1) {
    purchase.items.slice(1).forEach(([, count], i) => {
      const row = designElement('div', 'store-row');
      row.append(designElement('span', '', purchase.itemNames[i + 1] + ' × ' + count),
        designElement('b', '', money((purchase.unitPrices?.[i + 1] ?? products[purchase.items[i + 1][0]][2]) * count)));
      card.append(row);
    });
  }
  card.append(foot);
  return card;
}

const designMouseColors = [
  ['Đen', 'mouse-detail', 'BLK', [[100000, 12], [120000, 8], [130000, 6]]],
  ['Trắng', 'mouse-white', 'WHT', [[110000, 5], [130000, 4], [140000, 2]]],
  ['Đỏ', 'mouse-red', 'RED', [[115000, 7], [135000, 5]]],
  ['Xanh', 'mouse-blue', 'BLU', [[115000, 6], [135000, 0], [145000, 3]]],
];
const designPorts = ['USB-A', 'USB-C', 'Lightning'];

function seedDesignMouse(listing) {
  listing.variants = [];
  listing.variantPrices = new Map();
  listing.variantStocks = new Map();
  listing.variantDetails = new Map();
  for (const [color, image, code, choices] of designMouseColors) {
    choices.forEach(([price, stock], index) => {
      const connector = designPorts[index];
      const key = color + ' • ' + connector;
      listing.variants.push(key);
      listing.variantPrices.set(key, price);
      listing.variantStocks.set(key, stock);
      listing.variantDetails.set(key, {color, connector, sku: 'TN-M1-' + code + ['', '-C', '-L'][index], image});
    });
  }
}

function renderDesignDetail(item, unavailable = false) {
  const page = byId('design-detail');
  page.hidden = !item && !unavailable;
  if (page.hidden) return;
  const [productPath, search] = location.hash.split('?');
  const params = new URLSearchParams(search);
  const from = params.get('from');
  const fromSaved = productPath.endsWith('/da-luu');
  const fromCart = from === '#gio-hang';
  const [originPath, originQuery] = (from || '').split('?');
  const fromCartResults = originPath === '#catalog' && new URLSearchParams(originQuery).get('from') === 'cart';
  const fromShop = /^#cua-hang\/[^/?#]+$/.test(from?.split('?')[0] || '');
  const fromHome = from === '#san-pham';
  const fromReview = from?.split('?')[0] === '#don-hang' && new URLSearchParams(from.split('?')[1]).has('rate');
  const backLabel = fromSaved ? 'Về mục đã lưu' : fromCart ? 'Về giỏ hàng' :
    fromShop ? 'Về cửa hàng' : fromHome ? 'Về trang chủ' : fromReview ? 'Về đánh giá' : 'Khám phá sản phẩm';
  const backPath = fromSaved ? '#muc-da-luu' :
    fromCart || fromShop || fromHome || fromReview || from?.split('?')[0] === '#catalog' ? from : '#catalog';
  if (unavailable) {
    const heading = designElement('h1', '', 'Sản phẩm hiện không khả dụng');
    heading.tabIndex = -1;
    page.replaceChildren(heading, storeLink(backLabel, backPath));
    document.title = heading.textContent + ' | UniGear';
    heading.focus();
    return;
  }
  if (!item) return;
  const id = item.id;
  const listing = listings[id];
  const listedVariants = (listing.variants || []).filter(name => !listing.archivedVariants?.has(name));
  const requestedVariant = params.get('variant');
  const availableVariants = listedVariants.filter(name => variantOnSale(id, name) || name === requestedVariant);
  const unavailableSelection = requestedVariant && !availableVariants.includes(requestedVariant);
  let variant = availableVariants.includes(requestedVariant) ? requestedVariant :
    availableVariants.find(v => productStock(id, v) > 0) || availableVariants[0] || '';
  function selectVariant(name) {
    if (!availableVariants.includes(name) || (name === variant && params.get('variant') === name)) return;
    variant = name;
    page.querySelector('.design-variant-link-notice')?.remove();
    params.set('variant', name);
    history.pushState(history.state, '', productPath + '?' + params);
    refresh();
  }
  page.innerHTML = `<h1 tabindex="-1"></h1><p class="design-byline"></p>
    <div class="design-detail-columns">
      <section class="design-surface"><h2>Ảnh đang chọn</h2><img class="design-detail-photo" alt="">
        <p class="design-selected"></p><strong class="design-stock"></strong></section>
      <section class="design-surface"><h2 class="design-name"></h2><p class="design-product-intro" hidden></p><p>Giá bán</p><strong class="design-detail-price"></strong>
        <div class="design-options"></div><div class="design-sku"><strong></strong><p></p></div>
        <p class="design-stock-note" hidden></p>
        <label>Số lượng<input type="number" min="1" step="1" value="1" required></label>
        <div class="design-detail-actions"><button type="button" class="design-action primary">Thêm vào giỏ</button>
        <button type="button" class="design-action" data-message>Chat với shop</button></div>
      </section></div>
    <section class="design-surface"><h2>Mô tả sản phẩm</h2><p class="design-description"></p></section>
    <div class="design-product-reviews"></div><div class="store-actions"><a class="design-action design-detail-back">Khám phá sản phẩm</a></div>`;
  const name = products[id][0];
  const back = page.querySelector('.design-detail-back');
  back.href = backPath;
  back.textContent = backLabel;
  const heading = page.querySelector('h1');
  heading.textContent = name;
  if (unavailableSelection) {
    const notice = designElement('p', 'remove-confirmation-note design-variant-link-notice', variant
      ? 'Phiên bản trong liên kết hiện không còn bán. Kiểm tra phiên bản đang hiển thị trước khi thêm vào giỏ.'
      : 'Phiên bản trong liên kết hiện không còn bán.');
    page.querySelector('.design-detail-columns').before(notice);
  }
  page.querySelector('.design-name').textContent = name;
  const intro = page.querySelector('.design-product-intro');
  const description = listing.description || (id === 8 ? 'Chuột nhỏ gọn, nhiều lựa chọn màu và đầu kết nối cho góc học tập.' : '');
  intro.textContent = description;
  intro.hidden = !description;
  page.querySelector('.design-description').textContent = listing.description ||
    ('Cửa hàng: ' + shopForProduct(id) + ' • Danh mục: ' + products[id][1] +
      (listing.variants?.length ? '. Mỗi tổ hợp có giá, ảnh và tồn kho riêng.' : ''));
  const quantity = page.querySelector('input');
  const add = page.querySelector('.primary');
  const options = page.querySelector('.design-options');
  const image = page.querySelector('img');
  image.alt = name;
  const fallback = designElement('span', 'device ' + products[id][3]);
  image.after(fallback);
  let variantPhotoUrl;
  function refresh() {
    const detail = listing.variantDetails?.get(variant);
    const available = isPublished(id) && validVariant(id, variant) ? productStock(id, variant) - cartQuantity(id, variant) : 0;
    if (variantPhotoUrl) URL.revokeObjectURL(variantPhotoUrl);
    variantPhotoUrl = detail?.photoFile ? URL.createObjectURL(detail.photoFile) : '';
    if (variantPhotoUrl) {
      const url = variantPhotoUrl;
      const release = () => URL.revokeObjectURL(url);
      image.onload = image.onerror = release;
    }
    const photo = variantPhotoUrl || (detail?.image ? 'assets/figma/' + detail.image + '.svg' : listing.photo);
    if (photo) image.src = photo;
    image.hidden = !photo;
    fallback.hidden = Boolean(photo);
    page.querySelector('.design-selected').textContent = variant;
    page.querySelector('.design-detail-price').textContent = money(productPrice(id, variant));
    const sku = page.querySelector('.design-sku');
    sku.querySelector('strong').textContent = variant ? 'Đã chọn: ' + variant : '';
    sku.querySelector('p').textContent = (variant ? 'Mã loại: ' + variantSku(id, variant) + '　|　' : '') +
      'Tồn kho: ' + productStock(id, variant);
    const stock = page.querySelector('.design-stock');
    const note = page.querySelector('.design-stock-note');
    const paused = Boolean(variant && !variantOnSale(id, variant));
    const soldOut = !validVariant(id, variant) || productStock(id, variant) < 1;
    stock.textContent = paused ? 'NGỪNG BÁN' : soldOut ? 'TẠM HẾT HÀNG' : 'CÒN HÀNG';
    stock.dataset.available = String(!soldOut);
    note.hidden = available > 0;
    note.textContent = paused ? 'Loại đang chọn đã ngừng bán. Bạn có thể chọn phiên bản khác.' :
      soldOut ? 'Loại đang chọn đã hết hàng. Bạn có thể chọn màu hoặc đầu kết nối khác.' :
      'Bạn đã thêm số lượng tối đa của loại này vào giỏ.';
    quantity.max = Math.max(0, available);
    quantity.disabled = available < 1;
    if (available > 0 && quantity.valueAsNumber > available) quantity.value = available;
    add.disabled = available < 1;
    add.textContent = paused ? 'Đã ngừng bán' : soldOut ? 'Tạm hết hàng' : available < 1 ? 'Đã thêm tối đa' : 'Thêm vào giỏ';
    options.replaceChildren();
    if (!detail?.color || !detail.connector || availableVariants.some(name => {
      const option = listing.variantDetails?.get(name);
      return !option?.color || !option.connector;
    })) {
      if (availableVariants.length) {
        const label = designElement('label', '', 'Phiên bản');
        const select = document.createElement('select');
        select.append(...availableVariants.map(v => new Option(v, v, false, v === variant)));
        select.onchange = () => {
          selectVariant(select.value);
          options.querySelector('select')?.focus();
        };
        label.append(select);
        options.append(label);
      }
      if (!detail?.color || !detail.connector) return;
    }
    for (const [field, label] of [['color', 'Màu'], ['connector', 'Đầu kết nối']]) {
      const group = document.createElement('fieldset');
      group.append(designElement('legend', '', label + ': ' + detail[field]));
      const values = new Set(availableVariants.map(name => listing.variantDetails.get(name)?.[field]).filter(Boolean));
      for (const value of values) {
        const selected = detail[field] === value;
        const option = designElement('button', 'design-action', (selected ? '✓ ' : '') + value);
        option.type = 'button';
        option.setAttribute('aria-pressed', String(selected));
        const color = field === 'color' ? value : detail.color;
        const connector = field === 'connector' ? value : detail.connector;
        const preferred = availableVariants.find(name => {
          const candidate = listing.variantDetails.get(name);
          return candidate?.color === color && candidate.connector === connector;
        });
        const key = id !== 8 && field === 'color' && !preferred
          ? availableVariants.find(name => listing.variantDetails.get(name)?.color === value)
          : preferred;
        option.disabled = !key;
        if (!key) option.title = 'Không có tổ hợp ' + color + ' / ' + connector;
        option.onclick = () => {
          selectVariant(key);
          options.querySelectorAll('fieldset')[field === 'color' ? 0 : 1]?.querySelector('[aria-pressed="true"]')?.focus();
        };
        group.append(option);
      }
      options.append(group);
    }
  }
  add.onclick = () => {
    if (!quantity.reportValidity()) return;
    if (!addCartUnit(id, variant, quantity.valueAsNumber)) return refresh();
    if (location.hash.split('?')[0].endsWith('/da-luu')) savedProducts.delete(id);
    saveDemoState();
    location.hash = 'gio-hang';
  };
  const shopLink = designElement('button', 'shop-text-link', shopForProduct(id));
  shopLink.type = 'button';
  shopLink.onclick = () => openStorefront(shopForProduct(id));
  const rating = ratingSummary(id) || (item.stars ? '★ ' + item.stars + ' • ' + item.ratings + ' đánh giá' : '');
  page.querySelector('.design-byline').replaceChildren(shopLink, rating ? ' • ' + rating : '');
  const reviews = ratingsForProduct(id);
  if (reviews.length) {
    const table = document.createElement('table');
    const headers = table.createTHead().insertRow();
    for (const label of ['Khách hàng', 'Đánh giá']) {
      const header = designElement('th', '', label);
      header.scope = 'col';
      headers.append(header);
    }
    const body = table.createTBody();
    for (const entry of reviews) {
      const row = body.insertRow();
      row.insertCell().textContent = entry.buyer;
      row.insertCell().textContent = entry.stars + '/5 sao';
    }
    const wrapper = page.querySelector('.design-product-reviews');
    wrapper.classList.add('admin-shop-table');
    wrapper.append(table);
  }
  const save = storeButton('', () => {
    if (savedProducts.has(id)) savedProducts.delete(id);
    else savedProducts.add(id);
    saveDemoState();
    updateSave();
  });
  function updateSave() {
    save.textContent = savedProducts.has(id) ? 'Bỏ lưu sản phẩm' : 'Lưu sản phẩm';
    save.setAttribute('aria-pressed', String(savedProducts.has(id)));
  }
  updateSave();
  page.querySelector('.design-detail-actions').append(save);
  page.querySelector('[data-message]').onclick = () => openShopMessages(shopForProduct(id));
  const actions = page.querySelector('.store-actions');
  if (fromCartResults) actions.append(storeLink('Quay lại giỏ hàng', '#gio-hang'));
  actions.append(storeButton('Xem cửa hàng', () => openStorefront(shopForProduct(id))),
    storeLink('Chính sách mua sắm', '#chinh-sach'));
  refresh();
  document.title = name + ' | UniGear';
  heading.focus({preventScroll: true});
  window.scrollTo(0, 0);
}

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

function renderDesignWallet() {
  const page = byId('design-wallet');
  const identity = demoIdentity();
  const account = marketplaceAccount();
  const receipts = checkoutPayments.filter(payment => (payment.buyer || '') === identity);
  const now = new Date();
  const monthly = receipts.filter(payment => !payment.refund && new Date(payment.at).getFullYear() === now.getFullYear() &&
    new Date(payment.at).getMonth() === now.getMonth()).reduce((sum, payment) => sum + payment.total, 0);
  const grid = designElement('div', 'design-wallet-grid');
  const balance = buyerBalance();
  for (const [label, value, note] of [
    ['Khả dụng', balance, 'Có thể dùng để thanh toán'],
    ['Đang chờ', 0, 'Người mua không có số dư chờ giải ngân'],
    ['Đã thanh toán tháng này', monthly, 'Tiền demo'],
  ]) {
    const card = designElement('section', 'design-surface');
    card.append(designElement('small', '', label), designElement('strong', 'design-wallet-amount', money(value)),
      designElement('p', '', note));
    grid.append(card);
  }

  const adjustments = identity ? (readMarketplace().walletLedger || [])
    .filter(entry => entry.wallet === identity && !receipts.some(payment => payment.refund && payment.ids.includes(entry.reference))) : [];
  const transactions = receipts.map(payment => ({
    at: payment.at,
    reference: payment.attempt || payment.ids.join(', '),
    reason: payment.refund ? 'Hoàn tiền' : 'Thanh toán',
    amount: payment.refund ? payment.total : -payment.total,
    orders: payment.ids,
    checkoutAttempt: payment.refund ? '' : payment.attempt,
  })).concat(adjustments).sort((left, right) => (right.at || '').localeCompare(left.at || ''));
  const history = designElement('div', 'admin-shop-table');
  const table = designElement('table');
  table.setAttribute('aria-label', 'Lịch sử giao dịch ví');
  const header = table.createTHead().insertRow();
  for (const label of ['Giao dịch', 'Loại', 'Số tiền', 'Số dư sau']) {
    const column = designElement('th', '', label);
    column.scope = 'col';
    header.append(column);
  }
  const body = table.createTBody();
  const transactionDetail = designElement('section', 'design-surface buyer-wallet-detail');
  transactionDetail.hidden = true;
  let after = balance;
  const requested = new URLSearchParams(location.hash.split('?')[1]).get('entry');
  const selectedEntry = requested && (transactions.find(entry => entry.id === requested) ||
    transactions.find(entry => entry.reference === requested));
  function showEntry(entry) {
    const title = designElement('h2', '', 'Chi tiết giao dịch');
    title.tabIndex = -1;
    transactionDetail.replaceChildren(title, designElement('p', '', entry.reference || '—'));
    if (entry.at) transactionDetail.append(designElement('p', '', formatStoreDateTime(entry.at)));
    for (const id of entry.orders || []) {
      if (orders.some(([orderId, , , , status]) => orderId === id && status === 4) && ownOrder(id)) {
        transactionDetail.append(storeLink('Xem khiếu nại ' + id, '#don-hang?' + new URLSearchParams({tab: 'claims', claim: id})));
        continue;
      }
      const purchase = purchasedOrders.get(id);
      if (!purchase || !ownOrder(id)) continue;
      transactionDetail.append(storeLink([id, purchase.shop, money(purchase.total)].join(' • '), buyerOrderDetailLink(id)));
    }
    if (entry.checkoutAttempt) {
      transactionDetail.append(storeLink('Xem xác nhận thanh toán', checkoutReceiptLink(entry.checkoutAttempt)));
    }
    transactionDetail.hidden = false;
    if (transactionDetail.isConnected) title.focus({preventScroll: true});
  }
  for (const entry of transactions) {
    const row = body.insertRow();
    const reference = entry.reference || entry.id || 'Xem giao dịch';
    const key = entry.id || entry.reference;
    row.insertCell().append(key
      ? storeLink(reference, '#vi-demo?' + new URLSearchParams({entry: key}), 'design-action')
      : storeButton(reference, () => showEntry(entry)));
    const amount = (entry.amount >= 0 ? '+' : '−') + money(Math.abs(entry.amount));
    for (const text of [entry.reason, amount, money(after)]) row.insertCell().textContent = text;
    after -= entry.amount;
  }
  if (!transactions.length) {
    const empty = body.insertRow().insertCell();
    empty.colSpan = 4;
    empty.textContent = 'Chưa có giao dịch.';
  }
  history.append(table);
  const title = designElement('h1', '', account?.fullName ? 'Ví demo của ' + account.fullName : 'Ví UniGear');
  page.replaceChildren(title,
    designElement('p', 'design-byline', 'Số dư mô phỏng dùng để mua sắm trên UniGear.'),
    grid, history, transactionDetail, storeLink('Tiếp tục mua sắm', '#san-pham', 'design-action primary'));
  if (selectedEntry) showEntry(selectedEntry);
}
