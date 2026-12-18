'use strict';
/*
 * Bridge between the pages and the UniGear REST API (docs/API.md).
 * The pages were designed against a "shop/..." contract with snake_case rows. Every call still goes through
 * api(path, method, data, signal); this file sends it to the real endpoints under api/v1 and reshapes the answer
 * into the fields the pages read. A call for a feature the backend does not have yet answers 501 with a clear
 * message instead of breaking the page.
 */
// Everything lives inside one function scope so no helper name can clash with the pages' own globals
// (pages/login.js has its own login(), for example); only api() is visible to the pages.
const api = (() => {
const API_V1 = 'api/v1/';
const SHIPPING_FEE = 30000;
const NOT_AVAILABLE = 'Chức năng này chưa có trong phiên bản hiện tại.';

async function http(path, method = 'GET', data, signal) {
  const multipart = data instanceof FormData;
  const res = await fetch(API_V1 + path, {
    method, cache: 'no-store', credentials: 'same-origin', signal,
    headers: multipart || data === undefined ? {} : {'Content-Type': 'application/json'},
    body: multipart || data === undefined ? data : JSON.stringify(data)
  });
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = null; }
  if (!res.ok) {
    const details = body?.details || [];
    const error = new Error([...new Set(details.map(apiMessage))].join(' ') || 'Yêu cầu chưa thực hiện được. Vui lòng thử lại.');
    error.status = res.status;
    error.details = details;       // the English originals, for code that reacts to one exact error
    throw error;
  }
  return {body, headers: res.headers};
}
const get = (path, signal) => http(path, 'GET', undefined, signal).then(r => r.body);
const send = (path, method, data, signal) => http(path, method, data, signal).then(r => r.body);

// Walks every page of a paged list (100 rows a page, totals in the X-Total-Pages header)
async function getAll(path, signal) {
  const join = path.includes('?') ? '&' : '?';
  let page = 1, rows = [];
  for (;;) {
    const r = await http(path + join + 'size=100&page=' + page, 'GET', undefined, signal);
    rows = rows.concat(r.body || []);
    if (page >= Number(r.headers.get('X-Total-Pages') || 1)) return rows;
    page++;
  }
}
function fail(message, status = 400) { const e = new Error(message); e.status = status; throw e; }
const notAvailable = () => fail(NOT_AVAILABLE, 501);
const currentRole = () => (typeof account !== 'undefined' && account?.role || '').toUpperCase();

// ---------- shapes the pages read ----------
// Seed images are stored as /images/...; the app runs under /unigear/, so add that prefix
const CONTEXT = new URL('.', location.href).pathname;
const img = u => typeof u === 'string' && u.startsWith('/images/') ? CONTEXT + u.slice(1) : u;
const label = name => (name || '').replaceAll(' - ', ' / ');
const toAccount = u => ({id: u.userId, user_id: u.userId, email: u.email, name: u.fullName, fullName: u.fullName,
  full_name: u.fullName, phone: u.phone, role: u.roleCode, code: u.roleCode, status: u.status, balance: Number(u.balance)});
const toStore = s => ({...s, store_id: s.storeId, owner_id: s.ownerId, address: s.storeAddress,
  store_address: s.storeAddress, logo_url: s.logoUrl, review_reason: s.reviewReason});
const toVariant = v => ({...v, variant_id: v.variantId, name: label(v.name), price: Number(v.price),
  imageUrl: img(v.imageUrl), image_url: img(v.imageUrl), image: img(v.imageUrl), deleted_at: null});
const toProduct = p => ({...p, product_id: p.productId, store_id: p.storeId, category_id: p.categoryId,
  category_name: p.categoryName, thumbnailUrl: img(p.thumbnailUrl), thumbnail_url: img(p.thumbnailUrl), created_at: p.createdAt,
  minPrice: p.minPrice == null ? null : Number(p.minPrice), stars: 0, ratings: 0,
  variants: p.variants?.map(toVariant)});
const toAddress = a => ({address_id: a.addressId, province: a.province, district: a.district, ward: a.ward,
  detail: a.detail, is_default: !!a.isDefault});
const toClaim = c => ({complaint_id: c.complaintId, order_id: c.orderId, store_id: c.storeId, shop: c.storeName,
  customer: c.customerName, reason: c.reason, status: c.status, admin_note: c.adminNote, created_at: c.createdAt,
  resolved_at: c.resolvedAt});
const toMessage = m => ({message_id: m.messageId, content: m.content, sent_at: m.sentAt, sender_side: m.senderSide,
  mine: m.mine, is_read: m.read});

// Store names for cart lines and quote groups (cached for a minute)
let storeCache = null, storeCacheAt = 0;
async function storeNames() {
  if (!storeCache || Date.now() - storeCacheAt > 60000) {
    storeCache = new Map((await get('stores')).map(s => [s.storeId, s.name]));
    storeCacheAt = Date.now();
  }
  return storeCache;
}

// ---------- session and account ----------
async function login(roleKey, data, signal) {
  const user = await send('sessions', 'POST', {email: data.email, password: data.password}, signal);
  if (roleKey && user.roleCode.toLowerCase() !== roleKey) {
    await send('sessions', 'DELETE').catch(() => {});
    const name = {customer: 'người mua', seller: 'người bán', admin: 'quản trị viên'}[roleKey] || roleKey;
    fail('Tài khoản này không phải tài khoản ' + name + '. Hãy chọn đúng cổng đăng nhập.', 403);
  }
  return toAccount(user);
}

// ---------- cart and checkout ----------
async function cartLines() {
  const [cart, names] = await Promise.all([get('cart/items'), storeNames()]);
  return (cart.items || []).map(i => ({variant: i.variantId, variant_id: i.variantId, product: i.productId,
    productId: i.productId, shop: i.storeId, store_id: i.storeId, shopName: names.get(i.storeId) || 'Shop ' + i.storeId,
    name: i.productName, option: label(i.variantName), image: img(i.imageUrl), price: Number(i.price), stock: i.stock,
    quantity: i.quantity, selected: !!i.selected, shipping: SHIPPING_FEE}));
}
async function setCartLine(variantId, data) {
  const quantity = Number(data?.quantity ?? 1);
  if (data?.add) { await send('cart/items', 'POST', {variantId: Number(variantId), quantity}); return null; }
  if (!quantity) { await send('cart/items/' + variantId, 'DELETE'); return null; }
  await send('cart/items/' + variantId, 'PATCH', {quantity, selected: data?.selected !== false});
  return null;
}
async function quote() {
  const groups = new Map();
  for (const l of (await cartLines()).filter(line => line.selected)) {
    const g = groups.get(l.shop) || {shop: l.shop, name: l.shopName, subtotal: 0, shipping: SHIPPING_FEE, total: 0};
    g.subtotal += l.price * l.quantity;
    g.total = g.subtotal + g.shipping;
    groups.set(l.shop, g);
  }
  const list = [...groups.values()];
  return {groups: list, total: list.reduce((sum, g) => sum + g.total, 0), token: 'cart'};
}
const RECEIPT = 'unigear-receipt:';
async function checkout(attempt) {
  const saved = sessionStorage.getItem(RECEIPT + attempt.requestId);
  if (saved) return JSON.parse(saved);     // the same attempt sent again never pays twice
  let orders;
  try {
    orders = await send('orders', 'POST', {recipientName: attempt.name, phone: attempt.phone, address: attempt.address});
  } catch (e) {
    if (/sold out|Only \d+ left/.test(e.details?.join())) e.status = 409;   // the page's "sold out" case
    throw e;
  }
  const receipt = {orders: orders.map(o => o.orderId).join(',')};
  sessionStorage.setItem(RECEIPT + attempt.requestId, JSON.stringify(receipt));
  return receipt;
}

// ---------- orders: one row per order line, as the pages group them ----------
function orderLines(orders) {
  const rows = [];
  for (const o of orders) {
    const head = {order_id: o.orderId, code: 'UG' + o.orderId, store_id: o.storeId, shop: o.storeName,
      status: o.status, shipping_fee: Number(o.shippingFee), discount: 0,
      total: Number(o.totalAmount), created_at: o.createdAt, recipient_name: o.recipientName, phone: o.phone,
      address: o.address, cancel_reason: o.cancelReason};
    (o.items || []).forEach((i, n) => rows.push({...head, order_item_id: i.orderItemId,
      product_id: i.productId, variant_id: i.variantId, name: i.productName, variant: label(i.variantName),
      image: img(i.imageUrl), price: Number(i.price), quantity: i.quantity, rating: i.rating}));
  }
  return rows;
}
const ORDER_ACTIONS = {confirm: 'CONFIRMED', ship: 'SHIPPING', receive: 'DELIVERED', cancel: 'CANCELLED'};
async function orderAction(id, data) {
  const status = ORDER_ACTIONS[data?.action];
  if (!status) notAvailable();
  return send('orders/' + id, 'PATCH', {status, reason: data.reason});
}

// ---------- wallet and addresses ----------
async function wallet() {
  const w = await get('wallet');
  return {balance: Number(w.balance), pending: null, entries: (w.transactions || []).map(t => ({id: t.transactionId,
    transaction_id: t.transactionId, order_id: t.orderId, type: t.type, amount: Number(t.amount), created_at: t.createdAt}))};
}
async function saveAddress(id, data) {
  const existing = id ? (await get('addresses')).find(a => String(a.addressId) === String(id)) : null;
  const body = {province: data.province, district: data.district, ward: data.ward, detail: data.detail,
    isDefault: id ? !!existing?.isDefault : !!data.is_default};
  return toAddress(await send(id ? 'addresses/' + id : 'addresses', id ? 'PUT' : 'POST', body));
}
async function makeDefaultAddress(id) {
  const a = (await get('addresses')).find(x => String(x.addressId) === String(id));
  if (!a) fail('Không tìm thấy địa chỉ.', 404);
  return toAddress(await send('addresses/' + id, 'PUT', {province: a.province, district: a.district, ward: a.ward,
    detail: a.detail, isDefault: true}));
}

// ---------- seller and admin workspace ----------
async function workspaceData() {
  if (currentRole() === 'ADMIN') {
    const [shops, users, products] = await Promise.all([get('admin/stores'), getAll('admin/users'), getAll('admin/products')]);
    const names = new Map(shops.map(s => [s.storeId, s.name]));   // shop name column of the review table
    return {shops: shops.map(toStore), accounts: users.map(toAccount),
      products: products.map(p => ({...toProduct(p), shop: names.get(p.storeId) || ''}))};
  }
  const shop = await get('stores/me');
  const products = shop.status === 'ACTIVE' ? await get('stores/me/products') : [];
  return {shops: [toStore(shop)], accounts: [], products: products.map(p => ({...toProduct(p), shop: shop.name}))};
}
const productPath = id => currentRole() === 'ADMIN' ? 'admin/products/' + id : 'stores/me/products/' + id;
async function productDetail(id) {
  const p = await get(productPath(id));
  return {product: toProduct({...p, variants: undefined}), variants: (p.variants || []).map(toVariant),
    options: p.options || []};
}
async function uploadImage(file) {
  if (!file || !file.size) return null;
  const form = new FormData();
  form.append('file', file);
  return (await send('uploads/images', 'POST', form)).url;
}
async function createProduct(payload) {
  let listing = payload, image = null;
  if (payload instanceof FormData) {
    listing = JSON.parse(await payload.get('listing').text());
    image = await uploadImage(payload.get('file'));
  }
  const chosen = listing.options;          // {'Phiên bản': '256GB', 'Màu sắc': 'Đen'}; {} = a product with one version
  const created = await send('products', 'POST', {categoryId: Number(listing.categoryId), name: listing.name,
    description: listing.description, thumbnailUrl: image,
    options: Object.entries(chosen).map(([name, value]) => ({name, values: [value]})),
    variants: [{price: Number(listing.price), stock: Number(listing.stock), imageUrl: image, options: chosen}]});
  return {id: created.productId, product_id: created.productId};
}
async function updateProduct(id, input) {
  const current = await get(productPath(id));
  return send('products/' + id, 'PUT', {categoryId: Number(input.categoryId), name: input.name,
    description: input.description, thumbnailUrl: current.thumbnailUrl});
}
const addVariant = (id, input) => send('products/' + id + '/variants', 'POST', {price: Number(input.price),
  stock: Number(input.stock), options: input.options});
async function updateVariant(id, variantId, input) {
  const current = await get(productPath(id));
  const v = (current.variants || []).find(x => String(x.variantId) === String(variantId));
  return send('products/' + id + '/variants/' + variantId, 'PUT', {price: Number(input.price),
    stock: Number(input.stock), imageUrl: v?.imageUrl || null});
}
// Upload a new photo for one variant. The photo of the first variant is also the one on the product card.
async function replacePhoto(id, variantId, file) {
  const imageUrl = await uploadImage(file);
  const p = await get(productPath(id));
  const v = p.variants.find(x => String(x.variantId) === variantId) || p.variants[0];
  await send('products/' + id + '/variants/' + v.variantId, 'PUT', {price: v.price, stock: v.stock, imageUrl});
  if (v === p.variants[0]) await send('products/' + id, 'PUT', {categoryId: p.categoryId, name: p.name,
    description: p.description, thumbnailUrl: imageUrl});
  return null;
}
async function productVisibility(id, data) {
  if (currentRole() === 'ADMIN') {
    return send('admin/products/' + id, 'PATCH', {status: data?.action === 'restore' ? 'APPROVED' : 'HIDDEN'});
  }
  if (data?.action === 'hide') { await send('products/' + id, 'DELETE'); return null; }
  return notAvailable();
}
const STORE_ACTIONS = {approve: 'ACTIVE', open: 'ACTIVE', reject: 'SUSPENDED', freeze: 'SUSPENDED'};
function storeAction(id, data) {
  const status = STORE_ACTIONS[data?.action];
  if (!status) notAvailable();
  return send('admin/stores/' + id, 'PATCH', {status, reason: data.reason}).then(toStore);
}

// ---------- chat and complaints ----------
async function rooms() {
  return (await get('conversations')).map(r => ({chat_room_id: r.chatRoomId, id: r.chatRoomId, store_id: r.storeId,
    customer_id: r.customerId, name: r.partnerName, full_name: r.partnerName, email: '', avatar: r.partnerAvatar,
    last_content: r.lastMessage, last_sent_at: r.lastSentAt, unread: r.unreadCount}));
}
// afterId: only the messages newer than this one (the open conversation asks every few seconds)
const roomMessages = (id, afterId) => get('conversations/' + id + '/messages' + (afterId ? '?afterId=' + afterId : ''))
  .then(list => list.map(toMessage));
async function claims() {
  const role = currentRole();
  if (role === 'SELLER') return [];
  return (await get(role === 'ADMIN' ? 'admin/complaints' : 'complaints')).map(toClaim);
}

const savedKey = () => 'unigear-saved:' + (typeof account !== 'undefined' && account?.id || 'guest');
const savedIds = () => JSON.parse(localStorage.getItem(savedKey()) || '[]');
const saveIds = ids => { localStorage.setItem(savedKey(), JSON.stringify(ids)); return null; };

// ---------- routes: [method, pattern, handler(match, data, signal, query)] ----------
const ROUTES = [
  ['GET', /^sessions$/, (m, d, s) => get('sessions/current', s)
    .then(u => u ? toAccount(u) : fail('Please log in first', 401))],
  ['POST', /^sessions$/, (m, d, s) => login(null, d, s)],
  ['DELETE', /^sessions$/, () => send('sessions', 'DELETE')],
  ['POST', /^users$/, (m, d) => send('users', 'POST', {fullName: d.fullName, password: d.password, email: d.email,
    phone: d.phone}).then(toAccount)],
  ['GET', /^categories$/, () => get('categories')],
  ['GET', /^products$/, (m, d, s, query) => getAll('products?' + query, s).then(list => list.map(toProduct))],
  // One page only (the catalog): the server filters, sorts and pages, so the browser never loads every product
  ['GET', /^products\/page$/, (m, d, s, query) => http('products?' + query, 'GET', undefined, s).then(r => ({
    items: (r.body || []).map(toProduct), total: Number(r.headers.get('X-Total-Count') || 0),
    pages: Number(r.headers.get('X-Total-Pages') || 1)}))],
  ['GET', /^products\/(\d+)$/, m => get('products/' + m[1]).then(toProduct)],
  ['GET', /^stores$/, () => get('stores').then(list => list.map(toStore))],
  ['GET', /^stores\/(\d+)$/, m => get('stores/' + m[1]).then(toStore)],

  ['PUT', /^shop\/profile$/, (m, d) => send('users/me', 'PATCH', {fullName: d.fullName || d.name, phone: d.phone})
    .then(toAccount)],
  ['PUT', /^shop\/password$/, (m, d) => send('users/me/password', 'PATCH',
    {oldPassword: d.current ?? d.oldPassword, newPassword: d.password ?? d.newPassword})],
  ['GET', /^shop\/addresses$/, () => get('addresses').then(list => list.map(toAddress))],
  ['POST', /^shop\/addresses$/, (m, d) => saveAddress(null, d)],
  ['PUT', /^shop\/addresses\/(\d+)\/default$/, m => makeDefaultAddress(m[1])],
  ['PUT', /^shop\/addresses\/(\d+)$/, (m, d) => saveAddress(m[1], d)],
  ['DELETE', /^shop\/addresses\/(\d+)$/, m => send('addresses/' + m[1], 'DELETE')],

  ['GET', /^shop\/cart$/, () => cartLines()],
  ['PUT', /^shop\/cart\/(\d+)$/, (m, d) => setCartLine(m[1], d)],
  ['POST', /^shop\/cart\/remove-selected$/, async (m, d) => {
    for (const v of d?.variants || []) await send('cart/items/' + v, 'DELETE');
    return null;
  }],
  ['POST', /^shop\/quote$/, () => quote()],
  ['POST', /^shop\/checkout$/, (m, d) => checkout(d)],
  ['GET', /^shop\/checkout\/([\w-]+)$/, m => JSON.parse(sessionStorage.getItem(RECEIPT + m[1]) || '{}')],

  ['GET', /^shop\/orders$/, () => getAll(currentRole() === 'ADMIN' ? 'admin/orders' : 'orders').then(orderLines)],
  ['POST', /^shop\/orders\/(\d+)$/, (m, d) => orderAction(m[1], d)],
  ['GET', /^shop\/wallet$/, () => wallet()],
  ['POST', /^shop\/wallet$/, (m, d) => send('admin/users/' + d.accountId + '/wallet-transactions', 'POST',
    {amount: Number(d.amount), reason: d.reason})],

  ['POST', /^shop\/stores\/(\d+)\/room$/, (m) => send('conversations', 'POST', {storeId: Number(m[1])})
    .then(r => ({id: r.chatRoomId, chat_room_id: r.chatRoomId}))],
  ['GET', /^shop\/rooms$/, () => rooms()],
  ['GET', /^shop\/rooms\/(\d+)$/, (m, d, s, query) => roomMessages(m[1], query.get('after'))],
  ['POST', /^shop\/rooms\/(\d+)$/, (m, d) => send('conversations/' + m[1] + '/messages', 'POST',
    {content: d.content, clientMessageId: crypto.randomUUID()}).then(toMessage)],

  ['GET', /^shop\/claims$/, () => claims()],
  ['GET', /^shop\/claims\/(\d+)\/conversation$/, m => get('admin/complaints/' + m[1] + '/conversation')
    .then(c => c.messages.map(toMessage))],
  ['POST', /^shop\/claims\/(\d+)\/decision$/, (m, d) => send('admin/complaints/' + m[1] + '/resolve', 'POST',
    {status: d.action === 'approve' ? 'APPROVED' : 'REJECTED', adminNote: d.note}).then(toClaim)],
  ['POST', /^shop\/claims\/(\d+)$/, (m, d) => send('complaints', 'POST', {reason: d.reason, orderId: Number(m[1])})
    .then(toClaim)],

  ['GET', /^shop\/workspace$/, () => workspaceData()],
  ['GET', /^shop\/metrics$/, () => get('products/ratings').then(list => list.map(r => ({product_id: r.product_id,
    stars: Number(r.stars), ratings: Number(r.ratings)})))],
  ['POST', /^shop\/products$/, (m, d) => createProduct(d)],
  ['GET', /^shop\/products\/(\d+)\/ratings$/, m => get('products/' + m[1] + '/reviews')],
  ['POST', /^shop\/reviews\/(\d+)$/, (m, d) => send('order-items/' + m[1] + '/review', 'POST',
    {stars: Number(d.stars), comment: d.comment})],
  ['POST', /^shop\/products\/(\d+)$/, (m, d) => send('admin/products/' + m[1], 'PATCH',
    {status: d.action === 'approve' ? 'APPROVED' : 'REJECTED'}).then(toProduct)],
  ['GET', /^shop\/management\/products\/(\d+)\/ratings$/, m => get('products/' + m[1] + '/reviews')],
  ['PUT', /^shop\/management\/products\/(\d+)\/visibility$/, (m, d) => productVisibility(m[1], d)],
  ['POST', /^shop\/management\/products\/(\d+)\/photo$/, (m, d, s, query) =>
    replacePhoto(m[1], query.get('variant'), d.get('file'))],
  ['POST', /^shop\/management\/products\/(\d+)\/variants$/, (m, d) => addVariant(m[1], d)],
  ['PUT', /^shop\/management\/products\/(\d+)\/variants\/(\d+)$/, (m, d) => updateVariant(m[1], m[2], d)],
  ['DELETE', /^shop\/management\/products\/(\d+)\/variants\/(\d+)$/, m =>
    send('products/' + m[1] + '/variants/' + m[2], 'DELETE')],
  ['GET', /^shop\/management\/products\/(\d+)$/, m => productDetail(m[1])],
  ['PUT', /^shop\/management\/products\/(\d+)$/, (m, d) => updateProduct(m[1], d)],

  ['POST', /^shop\/stores\/(\d+)$/, (m, d) => storeAction(m[1], d)],
  ['PUT', /^shop\/accounts\/(\d+)\/role$/, (m, d) => send('admin/users/' + m[1] + '/role', 'PATCH',
    {status: d.role}).then(toAccount)],
  ['PUT', /^shop\/accounts\/(\d+)\/status$/, (m, d) => send('admin/users/' + m[1], 'PATCH',
    {status: d.action === 'enable' ? 'ACTIVE' : 'DISABLED'}).then(toAccount)],
  ['GET', /^shop\/admin\/categories$/, () => get('categories').then(list => list.map(c => ({...c,
    category_id: c.categoryId, name: c.categoryName})))],
  ['POST', /^shop\/admin\/categories$/, (m, d) => send('categories', 'POST', {name: d.name})],
  ['PUT', /^shop\/admin\/categories\/(\d+)$/, (m, d) => send('categories/' + m[1], 'PUT', {name: d.name})],
  ['DELETE', /^shop\/admin\/categories\/(\d+)$/, m => send('categories/' + m[1], 'DELETE')],
  ['GET', /^shop\/admin\/ledger$/, () => get('admin/wallet-transactions')],
  ['GET', /^shop\/admin\/audit$/, () => get('admin/audit')],
  ['GET', /^shop\/admin\/mail-templates$/, () => get('admin/mail-templates')],
  ['POST', /^shop\/seller$/, (m, d) => send('stores/register', 'POST', {account: d.account, name: d.name,
    phone: d.phone, address: d.address}).then(toStore)],
  ['POST', /^shop\/admin\/customers$/, (m, d) => send('admin/users', 'POST', d).then(toAccount)],
  ['POST', /^shop\/admin\/sellers$/, (m, d) => send('admin/sellers', 'POST', {account: d.account, name: d.name,
    phone: d.phone, address: d.address}).then(toStore)],
  ['PUT', /^shop\/store-profile$/, (m, d) => send('stores/me', 'PUT', {name: d.name, phone: d.phone,
    address: d.address}).then(toStore)],
  // Saved products ("Mục đã lưu") are kept in this browser (localStorage), per account
  ['GET', /^shop\/saved-products$/, () => savedIds()],
  ['PUT', /^shop\/saved-products\/(\d+)$/, m => saveIds([...new Set([...savedIds(), Number(m[1])])])],
  ['DELETE', /^shop\/saved-products\/(\d+)$/, m => saveIds(savedIds().filter(id => id !== Number(m[1])))]
];

// Loading state for every request: while any call is running, <html> gets the "is-loading" class
// (a progress bar at the top and a busy cursor, see theme.css) and aria-busy for screen readers
let running = 0;
function busy(delta) {
  running = Math.max(0, running + delta);
  document.documentElement.classList.toggle('is-loading', running > 0);
  document.documentElement.setAttribute('aria-busy', String(running > 0));
}
async function route(path, method, data, signal) {
  const [route, search] = path.split('?');
  const query = new URLSearchParams(search || '');
  if (method === 'POST' && route === 'sessions') return login(null, data, signal);   // one login for all roles
  for (const [verb, pattern, handler] of ROUTES) {
    const match = verb === method && pattern.exec(route);
    if (match) return handler(match, data, signal, query);
  }
  return notAvailable();
};
async function api(path, method = 'GET', data, signal) {
  busy(1);
  try { return await route(path, method, data, signal); } finally { busy(-1); }
}
api.quiet = path => route(path, 'GET');      // background polling: no loading bar
return api;
})();
