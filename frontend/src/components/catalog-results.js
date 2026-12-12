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

