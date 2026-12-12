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

