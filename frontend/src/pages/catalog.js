'use strict';

const productSorts=[['new','Mới nhất'],['asc','Giá tăng dần'],['desc','Giá giảm dần'],['stars','Đánh giá cao']];
const productOrder={
  new:(a,b)=>b.productId-a.productId,
  asc:(a,b)=>a.minPrice-b.minPrice,
  desc:(a,b)=>b.minPrice-a.minPrice,
  stars:(a,b)=>b.stars-a.stars||b.ratings-a.ratings||b.productId-a.productId
};

// Home page: 4 products from 4 categories, the best rated ones first, then the newest ones
function homeProducts(products) {
  const rated=products.filter(p=>p.ratings).sort(productOrder.stars), picked=[];
  for(const p of [...rated,...products]){
    if(picked.length<4&&!picked.some(x=>x.categoryId===p.categoryId))picked.push(p);
  }
  return picked;
}

// "Hiển thị 21–40 / 98 sản phẩm", page size and page numbers. The state is in the address, so Back and reload keep it.
function productPager(total,current,size,makeRoute) {
  const pages=Math.ceil(total/size), bar=el('nav','table-pagination');
  bar.setAttribute('aria-label','Phân trang');
  const sizes=selectField('size','Mỗi trang',[10,20,50,100].map(n=>[n,n]));
  sizes.querySelector('select').value=size;
  sizes.onchange=event=>{location.hash=makeRoute('size',event.target.value);};
  bar.append(el('span','','Hiển thị '+((current-1)*size+1)+'–'+Math.min(total,current*size)+' / '+total+' sản phẩm'),sizes);
  const pageLink=(label,n,name)=>{const a=link(label,makeRoute('page',n));a.setAttribute('aria-label',name);return a;};
  if(current>1)bar.append(pageLink('‹',current-1,'Trang trước'));
  const first=Math.max(1,Math.min(current-2,pages-4));
  for(let n=first;n<=Math.min(pages,first+4);n++){
    const a=pageLink(String(n),n,'Trang '+n);
    if(n===current){a.classList.add('primary');a.setAttribute('aria-current','page');}
    bar.append(a);
  }
  if(current<pages)bar.append(pageLink('›',current+1,'Trang sau'));
  return bar;
}

async function catalog(page,query,shopId) {
  const wideHome=!shopId&&matchMedia('(min-width:1600px)').matches;
  if(wideHome)page.classList.add('wide-store-catalog');
  const mobile=!shopId&&matchMedia('(max-width:480px)').matches;
  const home=location.hash==='#san-pham'&&!mobile;
  page.classList.toggle('live-mobile-catalog',mobile);
  page.classList.add('buyer-catalog');
  const mobileVariants=new Map();
  function loadMobileVariant(id) {
    if(!mobileVariants.has(id)){
      mobileVariants.set(id,api('products/'+id).then(product=>
        product.variants.filter(v=>v.stock>0).sort((a,b)=>a.price-b.price)[0]||null
      ).catch(error=>{mobileVariants.delete(id);throw error;}));
    }
    return mobileVariants.get(id);
  }
  const [all,shops,categories,metrics]=await Promise.all([
    api('products'+(query.get('stock')==='available'?'?inStock=true':'')),api('stores'),api('categories'),api('shop/metrics')]);
  const stats=new Map(metrics.map(m=>[m.product_id,m]));
  for(const p of all)Object.assign(p,stats.get(p.productId));
  const categoryParam=query.get('category')||'';
  const selectedCategory=categories.find(c=>String(c.categoryId)===categoryParam||c.categoryName===categoryParam||catalogCategoryLabel(c.categoryName)===catalogCategoryLabel(categoryParam));
  const cat=selectedCategory?String(selectedCategory.categoryId):categoryParam;
  const searchText=(query.get('q')||'').trim();
  const keyword=searchText.toLocaleLowerCase('vi');
  const sort=productOrder[query.get('sort')]?query.get('sort'):'new';
  const shopNames=new Map(shops.map(s=>[s.storeId,s.name]));
  byId('keyword').value=query.get('q')||'';
  const makeRoute=(name,value)=>{
    const copy=new URLSearchParams(query);
    if(value)copy.set(name,value);else copy.delete(name);
    if(name!=='page')copy.delete('page');       // another filter, sort or size starts at page 1 again
    copy.delete('menu');
    copy.delete('sortMenu');
    return (shopId?'#shop/'+shopId:'#catalog')+'?'+copy;
  };
  const categoriesByName=new Map(categories.map(c=>[c.categoryName,c.categoryId]));
  // A category opens its products; "Tất cả sản phẩm" (empty name) opens the whole list
  const menu=designCategoryMenu({'Phụ kiện':[...categoriesByName.keys()]},name=>{
    location.hash='#catalog'+(name?'?category='+categoriesByName.get(name):'');
  });
  const menuState=query.get('menu');
  if(['open','computers','accessories'].includes(menuState)){
    menu.open=true;
    const group=menu.querySelector('[data-menu-group="'+menuState+'"]');
    if(group)group.open=true;
  }
  const controls=el('div','catalog-controls');
  controls.append(menu);
  const categoryName=selectedCategory?catalogCategoryLabel(selectedCategory.categoryName):'';
  const heading=shopId?shopNames.get(shopId)||'Cửa hàng':home
    ?'Được sinh viên yêu thích':categoryName||searchText||'Tất cả sản phẩm';
  if(mobile){
    const search=el('form','live-mobile-search');
    const searchField=field('q','Tìm sản phẩm','search',searchText);
    const input=searchField.querySelector('input');
    input.required=false;
    input.placeholder='iPhone, laptop, tai nghe…';
    search.append(searchField);
    search.onsubmit=event=>{event.preventDefault();location.hash=makeRoute('q',input.value.trim());};
    const filterTitle=title('Bộ lọc sản phẩm');
    filterTitle.className='mobile-filter-title';
    page.append(title('Khám phá'),filterTitle,search,controls);
  }else if(shopId)page.append(title(heading));
  else page.append(controls,title(heading));
  if(home)page.append(el('p','store-catalog-note','Giá dễ tiếp cận · Lựa chọn theo phân loại · Thanh toán bằng ví UniGear'));
  if(shopId){
    const shop=shops.find(item=>item.storeId===shopId);
    page.append(el('p','store-catalog-note',[shop?.description,'Shop đã được duyệt'].filter(Boolean).join(' • ')));
    page.append(button('Chat với shop',()=>openShopChat(shopId),primary));
    const tabs=el('nav','live-tabs shop-category-tabs');
    tabs.setAttribute('aria-label','Danh mục của shop');
    const available=new Set(all.filter(p=>p.storeId===shopId).map(p=>p.categoryId));
    const choices=[['','Tất cả sản phẩm'],...categories.filter(c=>available.has(c.categoryId)).map(c=>[String(c.categoryId),c.categoryName])];
    for(const [id,label] of choices){
      const tab=link(label,makeRoute('category',id));
      if(id===cat) tab.setAttribute('aria-current','page');
      tabs.append(tab);
    }
    page.append(tabs);
  }
  let matches=all.filter(p=>(!cat||String(p.categoryId)===cat)&&(!shopId||p.storeId===shopId)&&
    [p.name,p.description,p.categoryName,p.categoryName&&catalogCategoryLabel(p.categoryName),shopNames.get(p.storeId)].join(' ').toLocaleLowerCase('vi').includes(keyword));
  // Every filter works on every screen size ("Còn hàng" is asked from the API above)
  const wanted=Object.fromEntries(query);
  matches=matches.filter(p=>(!wanted.store||String(p.storeId)===wanted.store)&&(!wanted.rating||p.stars>=Number(wanted.rating))
    &&(!wanted.min||p.minPrice>=Number(wanted.min))&&(!wanted.max||p.minPrice<=Number(wanted.max)));
  matches.sort(productOrder[sort]);
  if(home)matches=homeProducts(matches);
  if(!home||wideHome){
    const sortField=el('details','catalog-sort-menu');
    sortField.open=query.get('sortMenu')==='1';
    const summary=el('summary','','Sắp xếp: '+productSorts.find(([value])=>value===sort)[1]);
    const choices=el('div','catalog-sort-options');
    for(const [value,label] of productSorts){
      const option=button(label,()=>{
        sortField.open=false;
        const next=makeRoute('sort',value);
        if(location.hash===next)summary.focus();
        else location.hash=next;
      });
      option.setAttribute('aria-pressed',String(value===sort));
      choices.append(option);
    }
    const backdrop=el('div','catalog-sort-backdrop');
    backdrop.onclick=()=>{sortField.open=false;};
    sortField.append(summary,backdrop,choices);
    sortField.onkeydown=event=>{
      if(event.key==='Escape'&&sortField.open){sortField.open=false;summary.focus();}
    };
    sortField.tabIndex=-1;       // for Safari, see designCategoryMenu
    sortField.onfocusout=event=>{
      if(event.relatedTarget&&!sortField.contains(event.relatedTarget))sortField.open=false;
    };
    const filters=el('details','catalog-filters');
    // Desktop: an always-visible filter bar under the category menu; mobile keeps the fold-out panel
    filters.open=!mobile||query.get('filters')==='open';
    if(!mobile)filters.classList.add('filter-bar');
    const active=['category','store','min','max','stock','rating'].filter(name=>query.get(name)).length;
    filters.append(el('summary','design-action','Bộ lọc'+(active?' ('+active+')':'')));
    const chooseShop=selectField('store','Cửa hàng',[['','Tất cả'],...shops.map(s=>[s.storeId,s.name])]);
    chooseShop.querySelector('select').required=false;chooseShop.querySelector('select').value=query.get('store')||'';
    const min=field('min','Giá từ (đ)','number',query.get('min')||''),max=field('max','Giá đến (đ)','number',query.get('max')||'');
    for(const f of [min,max]){f.querySelector('input').required=false;f.querySelector('input').min=0;}
    const categoryFilter=selectField('category','Danh mục',[['','Tất cả'],...categories.map(c=>[c.categoryId,c.categoryName])]);
    const stockFilter=selectField('stock','Tồn kho',[['','Tất cả'],['available','Còn hàng']]);
    const ratingFilter=selectField('rating','Đánh giá',[['','Tất cả'],['4','Từ 4 sao'],['5','5 sao']]);
    const filterSort=selectField('sort','Sắp xếp',productSorts);
    filterSort.querySelector('select').value=sort;
    for(const wrapper of [categoryFilter,stockFilter,ratingFilter]){
      const input=wrapper.querySelector('select');input.required=false;input.value=input.name==='category'?cat:query.get(input.name)||'';
    }
    const fields=shopId?[min,max,filterSort]:[categoryFilter,chooseShop,min,max,stockFilter,ratingFilter,filterSort];
    const filterForm=submitForm(fields,'Áp dụng bộ lọc',async d=>{
      if(d.min&&d.max&&Number(d.min)>Number(d.max))throw Error('Giá đến phải lớn hơn hoặc bằng giá từ.');
      const params=new URLSearchParams(query);for(const [key,value] of Object.entries(d)){if(value)params.set(key,value);else params.delete(key);}
      params.delete('filters');params.delete('page');
      location.hash=(shopId?'shop/'+shopId:'catalog')+'?'+params;
    });
    if(mobile)filterForm.append(button('Quay lại',()=>{filters.open=false;}));
    if(!mobile)filterForm.append(link('Đặt lại',shopId?'#shop/'+shopId:'#catalog','design-action'));
    filters.append(filterForm);
    if(mobile){
      filters.ontoggle=()=>{
        const next=makeRoute('filters',filters.open?'open':'');
        if(page.isConnected&&location.hash!==next){
          history.replaceState(history.state,'',next);
          window.scrollTo(0,0);
        }
      };
    }
    const tools=el('div','catalog-tools');
    tools.append(filters);
    if(mobile)tools.append(sortField);   // the desktop bar already has its own sort field
    (shopId?page:controls).append(tools);
  }
  if(!mobile&&!matches.length&&!home&&!shopId){
    page.classList.add('catalog-empty');
    const actions=el('div','store-actions');
    actions.append(link('Xóa bộ lọc','#catalog',primary),link('Về trang chủ','#san-pham'));
    page.replaceChildren(title('Không tìm thấy sản phẩm'),
      el('p','store-catalog-note','Không có kết quả phù hợp với từ khóa và bộ lọc hiện tại.'),
      el('p','remove-confirmation-note','Thử bỏ bớt bộ lọc hoặc dùng từ khóa ngắn hơn. Gợi ý: iPhone, laptop, tai nghe.'),actions);
    return;
  }
  const total=matches.length;
  const size=[10,20,50,100].includes(Number(query.get('size')))?Number(query.get('size')):20;
  const current=Math.min(Math.max(1,Number(query.get('page'))||1),Math.max(1,Math.ceil(total/size)));
  matches=matches.slice((current-1)*size,current*size);
  const grid=el('div','design-grid');
  const variantLoaders=new WeakMap();
  const observeVariants=mobile?new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      observeVariants.unobserve(entry.target);
      variantLoaders.get(entry.target)();
    }
  },{rootMargin:'180px'}):null;
  const returnQuery=new URLSearchParams({from:location.hash});
  for(const p of matches){
    const c=el('article','design-card'), photo=el('div','design-picture');
    photo.append(picture(p.thumbnailUrl,'',p.name));
    if(mobile){
      const detail='#p/'+p.productId+'?'+returnQuery;
      const name=el('h2');name.append(link(p.name,detail,'mobile-product-link'));
      const price=el('strong','design-price',currency(p.minPrice));
      const shop=shopNames.get(p.storeId)||'Cửa hàng';
      const metadata=el('p','mobile-product-meta',shop);
      const add=button('Thêm vào giỏ',async()=>{
          if(!requireBuyer())return;
          const variant=await loadMobileVariant(p.productId);
          if(!variant)throw Error('Sản phẩm đã hết hàng.');
          await api('shop/cart/'+variant.variantId,'PUT',{quantity:1,selected:true,add:true});
          location.hash='gio-hang';
      },primary);
      const showVariant=async()=>{
        try{
          const variant=await loadMobileVariant(p.productId);
          if(!variant){metadata.textContent=shop+' • Hết hàng';add.disabled=true;return;}
          metadata.textContent=shop+' • '+variant.name+' • Còn '+variant.stock;
          price.textContent=currency(variant.price);
          const src=productVariantImage(p.name,variant,p.thumbnailUrl);
          if(src){photo.firstElementChild.src=src;photo.firstElementChild.hidden=false;}
        }catch{metadata.textContent=shop+' • Chưa tải được tồn kho';}
      };
      c.append(name,photo,price,metadata,add);
      grid.append(c);
      if(grid.childElementCount<=3)showVariant();
      else{
        variantLoaders.set(c,showVariant);
        observeVariants.observe(c);
      }
      continue;
    }
    const shopName=shopNames.get(p.storeId);
    const badge=shopName?link(shopName,'#shop/'+p.storeId,'design-shop'):el('span','design-shop','Dành cho sinh viên');
    c.append(photo,badge,el('h2','',p.name),
      el('strong','design-price',currency(p.minPrice)),el('small','',p.ratings?'★ '+p.stars.toFixed(1)+' ('+p.ratings+' đánh giá)':'Chưa có đánh giá'),link('Xem sản phẩm','#p/'+p.productId+'?'+returnQuery)); grid.append(c);
  }
  page.append(grid);
  if(home)page.append(link('Xem tất cả sản phẩm','#catalog'));
  else if(total)page.append(productPager(total,current,size,makeRoute));
  if(!matches.length){
    page.append(el('p','','Không tìm thấy sản phẩm.'));
    if(query.size)page.append(link('Xóa bộ lọc và tìm kiếm',shopId?'#shop/'+shopId:'#catalog'));
  }
}
async function savedPage(page) {
  if(!requireBuyer())return;
  const [ids,products]=await Promise.all([api('shop/saved-products'),api('products')]);
  const saved=new Set(ids);
  const available=products.filter(p=>saved.has(p.productId));
  page.append(title('Mục đã lưu'));
  if(!available.length){
    page.append(el('p','','Bạn chưa lưu sản phẩm nào.'),link('Khám phá cửa hàng','#san-pham',primary));
    return;
  }
  for(const p of available){
    page.append(row(
      link(p.name,'#p/'+p.productId),
      el('strong','',currency(p.minPrice)),
      button('Bỏ lưu',async()=>{await api('shop/saved-products/'+p.productId,'DELETE');await render();})
    ));
  }
}
