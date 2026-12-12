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
