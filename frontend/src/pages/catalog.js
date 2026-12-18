'use strict';

// Sort choices of the catalog and the server sort each one asks for (GET /products?sort=...)
const productSorts=[['popular','Phổ biến'],['new','Mới nhất'],['sold','Bán chạy'],
  ['asc','Giá: Thấp đến cao'],['desc','Giá: Cao đến thấp']];
const serverSorts={popular:'rating:desc,sold:desc',new:'createdAt:desc',sold:'sold:desc',asc:'price:asc',desc:'price:desc'};
const ratingChoices=[['5','5 sao'],['4','Từ 4 sao trở lên']];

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
  const mobile=matchMedia('(max-width:480px)').matches;
  page.classList.add('buyer-catalog');
  page.classList.toggle('live-mobile-catalog',mobile&&!shopId);
  const sort=query.get('sort')==='stars'?'popular':serverSorts[query.get('sort')]?query.get('sort'):'popular';
  const size=[10,20,50,100].includes(Number(query.get('size')))?Number(query.get('size')):20;
  const searchText=(query.get('q')||'').trim();
  const [categories,shops,metrics]=await Promise.all([api('categories'),api('stores'),api('shop/metrics')]);
  const categoryParam=query.get('category')||'';
  const selectedCategory=categories.find(c=>String(c.categoryId)===categoryParam||c.categoryName===categoryParam||
    catalogCategoryLabel(c.categoryName)===catalogCategoryLabel(categoryParam));
  const cat=selectedCategory?String(selectedCategory.categoryId):'';
  // Only one page of products comes from the server: filters, sort and paging are done in SQL
  const ask=new URLSearchParams({sort:serverSorts[sort],size,page:Math.max(1,Number(query.get('page'))||1)});
  if(searchText)ask.set('q',searchText);
  if(cat)ask.set('categoryId',cat);
  if(shopId)ask.set('storeId',shopId);
  if(Number(query.get('min')))ask.set('minPrice',query.get('min'));
  if(Number(query.get('max')))ask.set('maxPrice',query.get('max'));
  if(['4','5'].includes(query.get('rating')))ask.set('minRating',query.get('rating'));
  const result=await api('products/page?'+ask);
  const stats=new Map(metrics.map(m=>[m.product_id,m]));
  for(const p of result.items)Object.assign(p,stats.get(p.productId));
  const shopNames=new Map(shops.map(s=>[s.storeId,s.name]));
  const total=result.total, pages=Math.max(1,result.pages), current=Math.min(Number(ask.get('page')),pages);
  byId('keyword').value=searchText;
  const base=shopId?'#shop/'+shopId:'#catalog';
  const makeRoute=(name,value)=>{
    const copy=new URLSearchParams(query);
    if(value)copy.set(name,value);else copy.delete(name);
    if(name!=='page')copy.delete('page');       // another filter, sort or size starts at page 1 again
    for(const key of ['menu','sortMenu','filters'])copy.delete(key);
    return base+(copy.size?'?'+copy:'');
  };
  const categoryName=selectedCategory?catalogCategoryLabel(selectedCategory.categoryName):'';
  const heading=shopId?shopNames.get(shopId)||'Cửa hàng':searchText?'Kết quả cho "'+searchText+'"':categoryName||'Tất cả sản phẩm';
  const grid=productGrid(result.items,shopNames,mobile&&!shopId);
  const empty=()=>{
    const box=el('div','catalog-empty-state');
    box.append(el('p','','Không tìm thấy sản phẩm phù hợp.'),
      el('p','store-catalog-note','Thử bỏ bớt bộ lọc hoặc dùng từ khóa ngắn hơn.'),link('Xóa bộ lọc',base,primary));
    return box;
  };
  if(mobile&&!shopId){
    mobileCatalog(page,{query,categories,cat,sort,searchText,makeRoute});
    page.append(total?grid:empty());
    if(pages>1)page.append(productPager(total,current,size,makeRoute));
    return;
  }

  // Desktop: categories and filters on the left, sort bar and products on the right (like the big marketplaces)
  if(shopId){
    const shop=shops.find(item=>item.storeId===shopId);
    page.append(title(heading));
    if(shop?.description)page.append(el('p','store-catalog-note',shop.description));
    page.append(button('Chat với shop',()=>openShopChat(shopId),primary));
  }
  const layout=el('div','catalog-layout'), side=el('aside','catalog-sidebar'), main=el('div','catalog-main');
  side.setAttribute('aria-label','Danh mục và bộ lọc');
  const shopCategories=shopId?new Set((await api('products?storeId='+shopId)).map(p=>p.categoryId)):null;
  const list=el('nav','catalog-category-list');
  list.setAttribute('aria-label','Danh mục');
  const allLink=link(shopId?'Tất cả sản phẩm':'Tất cả danh mục',makeRoute('category',''),'catalog-category-all');
  if(!cat)allLink.setAttribute('aria-current','page');
  list.append(allLink);
  for(const c of categories.filter(c=>!shopCategories||shopCategories.has(c.categoryId))){
    const a=link(catalogCategoryLabel(c.categoryName),makeRoute('category',String(c.categoryId)),'catalog-category-link');
    if(String(c.categoryId)===cat)a.setAttribute('aria-current','page');
    list.append(a);
  }
  const filters=el('section','catalog-filter-box');
  filters.append(el('h2','','Bộ lọc tìm kiếm'));
  const price=el('form','catalog-price-filter');
  price.noValidate=true;
  const priceInput=(name,placeholder)=>{
    const input=el('input');input.type='number';input.name=name;input.min=0;input.step=1000;input.inputMode='numeric';
    input.placeholder=placeholder;input.value=query.get(name)||'';input.setAttribute('aria-label',placeholder);
    return input;
  };
  const from=priceInput('min','₫ TỪ'), to=priceInput('max','₫ ĐẾN'), priceError=el('p','catalog-filter-error');
  priceError.setAttribute('role','alert');priceError.hidden=true;
  const range=el('div','catalog-price-range');range.append(from,el('span','','–'),to);
  const apply=el('button','design-action primary','Áp dụng');apply.type='submit';
  price.append(el('h3','','Khoảng giá'),range,priceError,apply);
  price.onsubmit=event=>{
    event.preventDefault();
    if(from.value&&to.value&&Number(from.value)>Number(to.value)){
      priceError.textContent='Giá đến phải lớn hơn hoặc bằng giá từ.';priceError.hidden=false;return;
    }
    const copy=new URLSearchParams(query);
    for(const input of [from,to]){if(Number(input.value)>0)copy.set(input.name,input.value);else copy.delete(input.name);}
    copy.delete('page');
    location.hash=base+(copy.size?'?'+copy:'');
  };
  const rating=el('div','catalog-rating-filter');
  rating.append(el('h3','','Đánh giá'));
  for(const [value,label] of ratingChoices){
    const chosen=query.get('rating')===value;
    const a=link('★ '+label,makeRoute('rating',chosen?'':value),'catalog-rating-link');
    if(chosen)a.setAttribute('aria-current','true');
    rating.append(a);
  }
  filters.append(price,rating,link('Xóa tất cả',shopId?base:'#catalog','design-action catalog-clear'));
  side.append(list,filters);

  if(!shopId)main.append(title(heading));
  const bar=el('div','catalog-sortbar');
  bar.append(el('span','catalog-sort-label','Sắp xếp theo'));
  for(const [value,label] of productSorts.slice(0,3)){
    const a=link(label,makeRoute('sort',value==='popular'?'':value),'design-action'+(sort===value?' primary':''));
    if(sort===value)a.setAttribute('aria-current','true');
    bar.append(a);
  }
  const priceSort=el('select','catalog-price-sort');
  priceSort.setAttribute('aria-label','Sắp xếp theo giá');
  priceSort.add(new Option('Giá',''));
  for(const [value,label] of productSorts.slice(3))priceSort.add(new Option(label,value));
  priceSort.value=['asc','desc'].includes(sort)?sort:'';
  priceSort.classList.toggle('chosen',Boolean(priceSort.value));
  priceSort.onchange=()=>{location.hash=makeRoute('sort',priceSort.value);};
  bar.append(priceSort);
  const mini=el('div','catalog-mini-pager');
  const step=(label,n,name)=>{
    if(n<1||n>pages){const b=el('span','catalog-mini-step',label);b.setAttribute('aria-disabled','true');return b;}
    const a=link(label,makeRoute('page',String(n)),'catalog-mini-step');a.setAttribute('aria-label',name);return a;
  };
  const position=el('span','');position.append(el('b','',String(current)),'/'+pages);
  mini.append(position,step('‹',current-1,'Trang trước'),step('›',current+1,'Trang sau'));
  bar.append(mini);
  main.append(bar,total?grid:empty());
  if(pages>1)main.append(productPager(total,current,size,makeRoute));
  layout.append(side,main);
  page.append(layout);
}

// Product cards. On phones each card also shows its cheapest variant in stock and an "add to cart" button.
function productGrid(products,shopNames,mobile) {
  const grid=el('div','design-grid');
  const returnQuery=new URLSearchParams({from:location.hash});
  const loaders=new WeakMap();
  const observer=mobile?new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);loaders.get(entry.target)();}
  },{rootMargin:'180px'}):null;
  for(const p of products){
    const c=el('article','design-card'), photo=el('div','design-picture');
    photo.append(picture(p.thumbnailUrl,'',p.name));
    const shop=shopNames.get(p.storeId)||'Cửa hàng';
    if(!mobile){
      c.append(photo,link(shop,'#shop/'+p.storeId,'design-shop'),el('h2','',p.name),
        el('strong','design-price',currency(p.minPrice)),
        el('small','',p.ratings?'★ '+p.stars.toFixed(1)+' ('+p.ratings+' đánh giá)':'Chưa có đánh giá'),
        link('Xem sản phẩm','#p/'+p.productId+'?'+returnQuery));
      grid.append(c);
      continue;
    }
    const name=el('h2');name.append(link(p.name,'#p/'+p.productId+'?'+returnQuery,'mobile-product-link'));
    const price=el('strong','design-price',currency(p.minPrice)), metadata=el('p','mobile-product-meta',shop);
    let cheapest;
    const loadVariant=()=>cheapest??=api('products/'+p.productId).then(product=>
      product.variants.filter(v=>v.stock>0).sort((a,b)=>a.price-b.price)[0]||null).catch(error=>{cheapest=null;throw error;});
    const add=button('Thêm vào giỏ',async()=>{
      if(!requireBuyer())return;
      const variant=await loadVariant();
      if(!variant)throw Error('Sản phẩm đã hết hàng.');
      await api('shop/cart/'+variant.variantId,'PUT',{quantity:1,selected:true,add:true});
      location.hash='gio-hang';
    },primary);
    const showVariant=async()=>{
      try{
        const variant=await loadVariant();
        if(!variant){metadata.textContent=shop+' • Hết hàng';add.disabled=true;return;}
        metadata.textContent=shop+' • '+variant.name;
        price.textContent=currency(variant.price);
        const src=productVariantImage(p.name,variant,p.thumbnailUrl);
        if(src){photo.firstElementChild.src=src;photo.firstElementChild.hidden=false;}
      }catch{metadata.textContent=shop;}
    };
    c.append(name,photo,price,metadata,add);
    grid.append(c);
    if(grid.childElementCount<=3)showVariant();
    else{loaders.set(c,showVariant);observer.observe(c);}
  }
  return grid;
}

// Phones: search box, category menu and a fold-out filter panel (category, price, stars, sort)
function mobileCatalog(page,{query,categories,cat,sort,searchText,makeRoute}) {
  const search=el('form','live-mobile-search');
  const searchField=field('q','Tìm sản phẩm','search',searchText);
  const input=searchField.querySelector('input');
  input.required=false;input.placeholder='iPhone, laptop, tai nghe…';
  search.append(searchField);
  search.onsubmit=event=>{event.preventDefault();location.hash=makeRoute('q',input.value.trim());};
  const categoriesByName=new Map(categories.map(c=>[c.categoryName,c.categoryId]));
  const menu=designCategoryMenu({'Phụ kiện':[...categoriesByName.keys()]},name=>{
    location.hash='#catalog'+(name?'?category='+categoriesByName.get(name):'');
  });
  const controls=el('div','catalog-controls');
  controls.append(menu);
  const filterTitle=title('Bộ lọc sản phẩm');
  filterTitle.className='mobile-filter-title';
  page.append(title('Khám phá'),filterTitle,search,controls);
  const filters=el('details','catalog-filters');
  filters.open=query.get('filters')==='open';
  const active=['category','min','max','rating'].filter(name=>query.get(name)).length;
  filters.append(el('summary','design-action','Bộ lọc'+(active?' ('+active+')':'')));
  const categoryFilter=selectField('category','Danh mục',[['','Tất cả'],...categories.map(c=>[c.categoryId,catalogCategoryLabel(c.categoryName)])]);
  const min=field('min','Giá từ (đ)','number',query.get('min')||''),max=field('max','Giá đến (đ)','number',query.get('max')||'');
  for(const f of [min,max]){const i=f.querySelector('input');i.required=false;i.min=0;i.inputMode='numeric';}
  const ratingFilter=selectField('rating','Đánh giá',[['','Tất cả'],...ratingChoices]);
  const sortFilter=selectField('sort','Sắp xếp',productSorts);
  for(const [wrapper,value] of [[categoryFilter,cat],[ratingFilter,query.get('rating')||''],[sortFilter,sort]]){
    const select=wrapper.querySelector('select');select.required=false;select.value=value;
  }
  const form=submitForm([categoryFilter,min,max,ratingFilter,sortFilter],'Áp dụng bộ lọc',async d=>{
    if(d.min&&d.max&&Number(d.min)>Number(d.max))throw Error('Giá đến phải lớn hơn hoặc bằng giá từ.');
    const params=new URLSearchParams(query);
    for(const [key,value] of Object.entries(d)){if(value)params.set(key,value);else params.delete(key);}
    for(const key of ['filters','page'])params.delete(key);
    location.hash='catalog?'+params;
  });
  form.append(button('Quay lại',()=>{filters.open=false;}));
  filters.append(form);
  filters.ontoggle=()=>{
    const next=makeRoute('filters',filters.open?'open':'');
    if(page.isConnected&&location.hash!==next){history.replaceState(history.state,'',next);window.scrollTo(0,0);}
  };
  const tools=el('div','catalog-tools');
  tools.append(filters);
  controls.append(tools);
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
