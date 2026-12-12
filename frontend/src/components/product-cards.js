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

