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

