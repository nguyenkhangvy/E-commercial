'use strict';

async function catalog(page,query,shopId) {
  const wideHome=!shopId&&matchMedia('(min-width:1600px)').matches;
  if(wideHome)page.classList.add('wide-store-catalog');
  const mobile=!shopId&&matchMedia('(max-width:480px)').matches;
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
  const [all,shops,categories,metrics]=await Promise.all([api('products'),api('stores'),api('categories'),api('shop/metrics')]);
  const stats=new Map(metrics.map(m=>[m.product_id,m]));
  for(const p of all)Object.assign(p,stats.get(p.productId));
  const categoryParam=query.get('category')||'';
  const selectedCategory=categories.find(c=>String(c.categoryId)===categoryParam||c.categoryName===categoryParam||catalogCategoryLabel(c.categoryName)===catalogCategoryLabel(categoryParam));
  const cat=selectedCategory?String(selectedCategory.categoryId):categoryParam;
  const searchText=(query.get('q')||'').trim();
  const keyword=searchText.toLocaleLowerCase('vi');
  const sortParam=query.get('sort');
  const sortOptions=[['desc','Giá giảm dần'],['asc','Giá tăng dần'],['new','Mới nhất'],['views','Lượt xem']];
  const normalizedSort=sortParam==='high'?'desc':sortParam==='low'?'asc':sortParam;
  const sort=sortOptions.some(([value])=>value===normalizedSort)?normalizedSort:(mobile?'asc':'new');
  const shopNames=new Map(shops.map(s=>[s.storeId,s.name]));
  byId('keyword').value=query.get('q')||'';
  const makeRoute=(name,value)=>{
    const copy=new URLSearchParams(query);
    if(value)copy.set(name,value);else copy.delete(name);
    copy.delete('menu');
    copy.delete('sortMenu');
    return (shopId?'#shop/'+shopId:'#catalog')+'?'+copy;
  };
  const menuGroups={};
  const categoriesByName=new Map(categories.map(c=>[c.categoryName,c.categoryId]));
  for(const c of categories){
    const group=/^(Laptop|PC|Tablet) /.test(catalogCategoryLabel(c.categoryName))?'Laptop, PC, Tablet':'Phụ kiện';
    (menuGroups[group] ||= []).push(c.categoryName);
  }
  const menu=designCategoryMenu(menuGroups,name=>{
    const params=new URLSearchParams(makeRoute('category',name?categoriesByName.get(name):'').split('?')[1]);
    params.delete('q');
    params.delete('selection');
    params.delete('scope');
    const label=name?catalogCategoryLabel(name):'';
    if(!shopId&&/^(Laptop|PC|Tablet) /.test(label)){
      params.delete('category');
      params.set('q',label);
    }else if(!shopId&&!name){
      params.set('scope','all');
      params.set('selection','featured');
    }
    location.hash=(shopId?'#shop/'+shopId:'#catalog')+(params.size?'?'+params:'');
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
  const heading=shopId?shopNames.get(shopId)||'Cửa hàng':location.hash==='#san-pham'
    ?'Được sinh viên yêu thích':categoryName||searchText||(query.get('scope')==='all'?'Tất cả sản phẩm':'Tìm món đồ hợp góc học tập');
  if(mobile){
    const search=el('form','live-mobile-search');
    const searchField=field('q','Tìm phụ kiện','search',searchText);
    const input=searchField.querySelector('input');
    input.required=false;
    input.placeholder='Chuột, bàn phím…';
    search.append(searchField);
    search.onsubmit=event=>{event.preventDefault();location.hash=makeRoute('q',input.value.trim());};
    const filterTitle=title('Bộ lọc sản phẩm');
    filterTitle.className='mobile-filter-title';
    page.append(title('Khám phá'),filterTitle,search,controls);
  }else if(shopId)page.append(title(heading));
  else page.append(controls,title(heading));
  if(!mobile&&location.hash==='#san-pham')page.append(el('p','store-catalog-note','Giá dễ tiếp cận · Lựa chọn theo phân loại · Thanh toán bằng ví UniGear'));
  if(shopId){
    const shop=shops.find(item=>item.storeId===shopId);
    page.append(el('p','store-catalog-note',[shop?.description,'Shop đã được duyệt'].filter(Boolean).join(' • ')));
    page.append(button('Chat với shop',async()=>{
      if(requireBuyer()) location.hash='tin-nhan/'+(await api('shop/stores/'+shopId+'/room','POST',{})).id;
    },primary));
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
  const featuredSelection=!mobile&&!shopId&&query.get('selection')==='featured';
  if(!mobile&&(location.hash==='#san-pham'||featuredSelection)){
    const featured=['Chuột Uni M1','Bàn phím K68','Tai nghe Study Pro','Giá đỡ laptop Fold'];
    matches.sort((a,b)=>(featured.includes(a.name)?featured.indexOf(a.name):4)-(featured.includes(b.name)?featured.indexOf(b.name):4));
    matches=featuredSelection?matches.filter(p=>featured.includes(p.name)):matches.slice(0,4);
  }
  if(mobile||wideHome||location.hash!=='#san-pham'){
    const sortField=el('details','catalog-sort-menu');
    sortField.open=query.get('sortMenu')==='1';
    const summary=el('summary','','Sắp xếp: '+sortOptions.find(([value])=>value===sort)[1]);
    const choices=el('div','catalog-sort-options');
    for(const [value,label] of sortOptions){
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
    sortField.onfocusout=event=>{
      if(event.relatedTarget&&!sortField.contains(event.relatedTarget))sortField.open=false;
    };
    const filters=el('details','catalog-filters');
    // Desktop: an always-visible filter bar under the category menu; mobile keeps the fold-out panel
    filters.open=!mobile||query.get('filters')==='open';
    if(!mobile)filters.classList.add('filter-bar');
    filters.append(el('summary','design-action',mobile?'Bộ lọc (6)':'Bộ lọc'));
    const chooseShop=selectField('store','Cửa hàng',[['','Tất cả'],...shops.map(s=>[s.storeId,s.name])]);
    chooseShop.querySelector('select').required=false;chooseShop.querySelector('select').value=query.get('store')||'';
    const min=field('min','Giá từ (đ)','number',query.get('min')||''),max=field('max','Giá đến (đ)','number',query.get('max')||'');
    for(const f of [min,max]){f.querySelector('input').required=false;f.querySelector('input').min=0;}
    const categoryFilter=selectField('category','Danh mục',[['','Tất cả'],...categories.map(c=>[c.categoryId,c.categoryName])]);
    const stockFilter=selectField('stock','Tồn kho',[['','Tất cả'],['available','Còn hàng']]);
    const ratingFilter=selectField('rating','Đánh giá',[['','Tất cả'],['4','Từ 4 sao'],['5','5 sao']]);
    if(mobile||wideHome)for(const wrapper of [categoryFilter,stockFilter,ratingFilter]){
      const input=wrapper.querySelector('select');input.required=false;input.value=input.name==='category'?cat:query.get(input.name)||'';
    }
    const filterSort=selectField('sort','Sắp xếp',[['new','Mới nhất'],['asc','Giá tăng dần'],['desc','Giá giảm dần'],['views','Lượt xem']]);
    filterSort.querySelector('select').value=sort;
    for(const wrapper of [categoryFilter,stockFilter,ratingFilter]){
      const input=wrapper.querySelector('select');input.required=false;input.value=input.name==='category'?cat:query.get(input.name)||'';
    }
    const fields=shopId?[min,max,filterSort]:[categoryFilter,chooseShop,min,max,stockFilter,ratingFilter,filterSort];
    const filterForm=submitForm(fields,mobile||wideHome?'Áp dụng bộ lọc':'Áp dụng',async d=>{
      if(d.min&&d.max&&Number(d.min)>Number(d.max))throw Error('Giá đến phải lớn hơn hoặc bằng giá từ.');
      const params=new URLSearchParams(query);for(const [key,value] of Object.entries(d)){if(value)params.set(key,value);else params.delete(key);}
      params.delete('filters');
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
    matches=matches.filter(p=>(!query.get('store')||String(p.storeId)===query.get('store'))&&(!query.get('min')||p.minPrice>=Number(query.get('min')))&&(!query.get('max')||p.minPrice<=Number(query.get('max'))));
    const tools=el('div','catalog-tools');
    tools.append(filters);
    if(mobile)tools.append(sortField);   // the desktop bar already has its own sort field
    controls.append(tools);
    if(!mobile&&!shopId)page.append(el('p','store-catalog-note',categoryName
      ?'Sản phẩm thuộc danh mục '+categoryName
      :searchText?matches.length+' sản phẩm • '+searchText:'Sắp xếp theo giá, thời gian đăng hoặc lượt xem'));
    if(mobile&&query.get('rating'))matches=matches.filter(p=>Number(p.stars)>=Number(query.get('rating')));
    if(mobile&&query.get('stock')==='available'){
      const availability=await Promise.all(matches.map(p=>loadMobileVariant(p.productId)));
      matches=matches.filter((p,index)=>availability[index]);
    }
    if(!featuredSelection||sort!=='new')matches.sort((a,b)=>sort==='asc'?a.minPrice-b.minPrice:sort==='desc'?b.minPrice-a.minPrice:sort==='views'?(b.views||0)-(a.views||0):b.productId-a.productId);
  }
  if(!mobile&&!matches.length && location.hash!=='#san-pham' && !shopId){
    page.classList.add('catalog-empty');
    const actions=el('div','store-actions');
    actions.append(link('Xóa bộ lọc','#catalog',primary),link('Về trang chủ','#san-pham'));
    page.replaceChildren(title('Không tìm thấy sản phẩm'),
      el('p','store-catalog-note','Không có kết quả phù hợp với từ khóa và bộ lọc hiện tại.'),
      el('p','remove-confirmation-note','Thử bỏ bớt bộ lọc hoặc dùng từ khóa ngắn hơn. Gợi ý: chuột, bàn phím, tai nghe.'),actions);
    return;
  }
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
      el('strong','design-price',currency(p.minPrice)),el('small','',(p.ratings?'★ '+Number(p.stars).toFixed(1)+' · ':'')+(p.views||0)+' lượt xem'),link('Xem sản phẩm','#p/'+p.productId+'?'+returnQuery)); grid.append(c);
  }
  page.append(grid);
  if(location.hash==='#san-pham')page.append(link('Xem tất cả sản phẩm','#catalog'));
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
