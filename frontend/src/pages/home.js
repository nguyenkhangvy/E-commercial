function addStorePage(id, className) {
  const page = designElement('section', className);
  page.id = id;
  page.hidden = true;
  byId('main-content').append(page);
  return page;
}

const storeRoles = [
  {key: 'customer', name: 'Người mua', title: 'Đăng nhập Customer', detail: 'Chào mừng trở lại. Món đồ tiếp theo đang chờ bạn.',
    flow: 'Khám phá → Giỏ nhiều shop → Thanh toán ví → Nhận hàng → Chấm sao.'},
  {key: 'seller', name: 'Người bán', title: 'Đăng nhập Seller', detail: 'Quản lý cửa hàng và đơn hàng tại một nơi.',
    flow: 'Mở shop → Sản phẩm & mã loại → Đơn hàng → Ví chờ / khả dụng → Nhận hàng trả.'},
  {key: 'admin', name: 'Quản trị sàn', title: 'Đăng nhập Admin', detail: 'Quản trị hoạt động sàn và các hồ sơ cần xử lý.',
    flow: 'Quản lý cửa hàng → Tài khoản / Sản phẩm → Theo dõi đơn → Hỗ trợ → Nhật ký hoạt động.'}
];

function signInRole() {
  return storeRoles.find(role => location.hash === '#dang-nhap/' + role.key);
}

function showStoreGuide(view) {
  const guide = byId('khong-gian');
  for (const panel of guide.children) {
    if (panel.dataset.guideView) panel.hidden = panel.dataset.guideView !== view;
  }
  if (!guide.querySelector('[data-guide-view]:not([hidden])')) {
    guide.querySelector('[data-guide-view="roles"]').hidden = false;
  }
  const viewport = guide.querySelector('[data-guide-view]:not([hidden]) .store-preview-viewport');
  if (viewport && !viewport.firstElementChild) {
    const frame = designElement('iframe', 'store-device-frame');
    frame.title = viewport.dataset.frameTitle;
    frame.width = viewport.dataset.width;
    frame.height = viewport.dataset.height;
    frame.src = viewport.dataset.source;
    viewport.append(frame);
  }
}

function buildStoreEntrance(currentAccount, sellerDestination = '#quan-ly') {
  const destinations = {customer: '#san-pham', seller: sellerDestination, admin: '#quan-ly'};
  const destinationFor = role => currentAccount()?.role === role
    ? destinations[role] : '#dang-nhap/' + role;
  const welcome = addStorePage('bat-dau', 'store-entrance');
  const guide = addStorePage('khong-gian', 'store-guide');
  const roles = designElement('div');
  roles.dataset.guideView = 'roles';
  guide.append(roles);
  const heading = designElement('h1', '', 'Công nghệ cho sinh viên.');
  heading.append(document.createElement('br'), 'Một sàn. Ba trải nghiệm.');
  welcome.append(designElement('b', 'entrance-brand', 'UNIGEAR / STUDENT TECH MARKETPLACE'), heading,
    designElement('p', 'entrance-prompt', 'Chọn không gian của bạn để bắt đầu.'));
  roles.append(designElement('h1', '', 'Chọn không gian của bạn'));
  for (const page of [welcome, roles]) {
    const cards = designElement('div', 'entrance-cards');
    for (const role of storeRoles) {
      const card = designElement('article', 'entrance-card');
      const label = {customer: 'Trải nghiệm Customer', seller: 'Trải nghiệm Seller', admin: 'Trải nghiệm Admin'}[role.key];
      const link = storeLink(label, destinationFor(role.key), 'design-action primary');
      link.addEventListener('click', () => {
        link.href = destinationFor(role.key);
      });
      card.append(designElement('h2','',role.name), designElement('p','',role.flow), link);
      cards.append(card);
    }
    page.append(cards);
  }
  const actions = designElement('nav', 'entrance-actions');
  actions.setAttribute('aria-label', 'Điều hướng UniGear');
  actions.append(storeLink('Mục lục toàn bộ tính năng', '#khong-gian?view=features', 'design-action primary'),
    storeLink('Tình huống cần kiểm chứng', '#khong-gian?view=scenarios', 'design-action primary'),
    storeLink('Mở bản mobile', '#khong-gian?view=mobile', 'design-action primary'));
  welcome.append(designElement('p', 'entrance-features', 'Ba vai trò • Ví Customer/Seller • Quản lý cửa hàng • Chấm sao 1–5'), actions);
  for (const [view, title, links] of [
    ['features', 'Mục lục toàn bộ tính năng', [
      ['Khám phá sản phẩm', '#san-pham'], ['Giỏ hàng và thanh toán', '#gio-hang'],
      ['Đơn hàng và khiếu nại', '#don-hang'], ['Ví UniGear', '#vi'], ['Tin nhắn với shop', '#tin-nhan'],
      ['Không gian người bán', '#dang-nhap/seller'], ['Không gian quản trị', '#dang-nhap/admin']
    ]],
    ['walkthrough', 'Hướng dẫn trình bày', [
      ['Trải nghiệm Customer', '#dang-nhap/customer'],
      ['Trải nghiệm Seller', '#dang-nhap/seller'],
      ['Trải nghiệm Admin', '#dang-nhap/admin'],
      ['Về mục lục', '#khong-gian?view=features']
    ]]
  ]) {
    const panel = designElement('section', 'store-journey');
    panel.dataset.guideView = view;
    panel.hidden = true;
    const list = designElement('nav', 'store-guide-links');
    list.setAttribute('aria-label', title);
    panel.append(designElement('h1', '', view === 'features' ? 'Chọn hành trình' : title));
    if (view === 'features') {
      for (const [index, role] of storeRoles.entries()) {
        const group = designElement('section', 'scenario-group');
        const actions = designElement('div', 'scenario-actions');
        const label = ['Customer', 'Seller', 'Admin'][index];
        const start = storeLink('Bắt đầu ' + label, destinationFor(role.key), 'design-action primary');
        start.addEventListener('click', () => { start.href = destinationFor(role.key); });
        actions.append(start,
          storeLink('Mục lục ' + label, '#khong-gian?view=' + role.key));
        group.append(designElement('h2', '', '0' + (index + 1) + ' • ' + label),
          designElement('p', 'store-journey-copy', role.flow), actions);
        panel.append(group);
        const rolePanel = designElement('section', 'store-journey');
        rolePanel.dataset.guideView = role.key;
        rolePanel.hidden = true;
        const roleLinks = designElement('nav', 'store-guide-links');
        const items = index === 0 ? links.slice(0, 5) : index === 1
          ? [['Hồ sơ mở shop', sellerDestination], ['Sản phẩm', '#quan-ly/san-pham?role=seller'], ['Đơn hàng', '#quan-ly/don-hang?role=seller']]
          : [['Quản lý tài khoản', '#quan-ly/tai-khoan?role=admin'], ['Quản lý cửa hàng', '#quan-ly/cua-hang?role=admin'], ['Khiếu nại', '#quan-ly/khieu-nai?role=admin']];
        roleLinks.append(...items.map(([name, url]) => storeLink(name, url)),
          storeLink('Về mục lục', '#khong-gian?view=features'));
        rolePanel.append(designElement('h1', '', 'Mục lục ' + label), roleLinks);
        guide.append(rolePanel);
      }
      list.append(storeLink('Tình huống cần kiểm chứng', '#khong-gian?view=scenarios'),
        storeLink('Mobile 375 × 667', '#khong-gian?view=mobile'),
        storeLink('Tablet', '#khong-gian?view=tablet-seller'),
        storeLink('Desktop 1920 × 1080', '#khong-gian?view=desktop'));
    } else {
      for (const [heading, copy] of [
        ['Mua nhiều shop', 'Thêm sản phẩm từ nhiều shop vào giỏ, kiểm tra phí giao hàng từng shop rồi thanh toán bằng ví.'],
        ['Mất mạng khi thanh toán', 'Kết nối lại để kiểm tra kết quả lần thanh toán đang chờ xác minh.'],
        ['Khiếu nại và hoàn tiền', 'Mở đơn cần hỗ trợ, gửi yêu cầu và theo dõi kết quả xử lý trong Đơn hàng.'],
        ['Quyền theo vai trò', 'Người mua theo dõi đơn, người bán xử lý đơn và quản trị viên xử lý yêu cầu.']
      ]) {
        const group = designElement('section', 'scenario-group');
        group.append(designElement('h2', '', heading), designElement('p', 'store-journey-copy', copy));
        panel.append(group);
      }
      list.append(...links.map(([label, url], index) => storeLink(label, url, index === 0 ? 'design-action primary' : 'design-action')));
    }
    panel.append(list);
    guide.append(panel);
  }
  const scenarios = designElement('section', 'store-scenarios');
  scenarios.dataset.guideView = 'scenarios';
  scenarios.hidden = true;
  scenarios.append(designElement('h1', '', 'Các tình huống cần kiểm chứng'));
  const groups = [
    ['Thanh toán an toàn', [
      ['Mất mạng giữa chừng', '#kiem-tra-thanh-toan?from=scenarios'],
      ['Không đủ số dư', '#thanh-toan?case=balance'],
      ['Hai người mua món cuối', '#thanh-toan?case=stock']
    ]],
    ['Khiếu nại và quyết định hoàn tiền', [
      ['Gửi yêu cầu hoàn tiền', '#don-hang?tab=shipping'],
      ['Hoàn thành công', '#don-hang?tab=claims']
    ]],
    ['Quyền và dữ liệu', [
      ['Role cố định', '#dang-nhap/customer'],
      ['Seller chờ duyệt', sellerDestination],
      ['Xóa mềm có lý do', '#quan-ly/san-pham?role=seller'],
      ['Sổ giao dịch bất biến', '#vi']
    ]],
    ['Ngoại lệ khác', [
      ['Upload lỗi', '#quan-ly/san-pham?role=seller'],
      ['Tài khoản vô hiệu', '#quan-ly/tai-khoan?role=admin'],
      ['Không có kết quả', '#catalog?q=unigear-000-khong-co-san-pham'],
      ['Email minh họa', '#quan-ly/email?role=admin']
    ]]
  ];
  for (const [heading, links] of groups) {
    const group = designElement('section', 'scenario-group');
    const actions = designElement('div', 'scenario-actions');
    actions.append(...links.map(([label, url], index) =>
      storeLink(label, url, index === 0 ? 'design-action primary' : 'design-action')));
    group.append(designElement('h2', '', heading), actions);
    scenarios.append(group);
  }
  const scenarioNav = designElement('nav', 'scenario-actions');
  scenarioNav.setAttribute('aria-label', 'Điều hướng tình huống');
  scenarioNav.append(storeLink('Về mục lục', '#khong-gian?view=features'),
    storeLink('Hướng dẫn trình bày', '#khong-gian?view=walkthrough'));
  const shopAction = designElement('div', 'scenario-actions');
  shopAction.append(storeLink('Đóng shop còn đơn mở', sellerDestination));
  scenarios.append(scenarioNav, shopAction);
  guide.append(scenarios);
  for (const [view, label, frameTitle, source, width, height] of [
    ['mobile', 'Bản mobile', 'UniGear trên mobile', '#catalog?sort=asc', 375, 667],
    ['tablet-seller', 'Tablet Seller', 'UniGear Tablet Seller', destinationFor('seller'), 768, 1024],
    ['tablet-admin', 'Tablet Admin', 'UniGear Tablet Admin', destinationFor('admin'), 768, 1024],
    ['desktop', 'Bản desktop', 'UniGear trên desktop', '#san-pham', 1920, 1080]
  ]) {
    const preview = designElement('section');
    preview.dataset.guideView = view;
    preview.hidden = true;
    preview.append(designElement('h1', '', label));
    if (view.startsWith('tablet-')) {
      const other = view === 'tablet-seller' ? 'Admin' : 'Seller';
      preview.append(storeLink('Tablet ' + other, '#khong-gian?view=tablet-' + other.toLowerCase()));
    }
    const viewport = designElement('div', 'store-preview-viewport');
    viewport.dataset.frameTitle = frameTitle;
    viewport.dataset.source = source;
    viewport.dataset.width = width;
    viewport.dataset.height = height;
    preview.append(viewport, storeLink('Về mục lục', '#khong-gian?view=features'));
    guide.append(preview);
  }
  const back = storeLink('Về trang bắt đầu','#bat-dau');
  back.classList.add('store-guide-back');
  guide.append(back);
}


