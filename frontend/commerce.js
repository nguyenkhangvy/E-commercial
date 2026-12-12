'use strict';
const byId = id => document.getElementById(id);
const el = designElement;
const link = storeLink;
const currencyNumberFormat = new Intl.NumberFormat('vi-VN',{maximumFractionDigits:0});
const currency = n => currencyNumberFormat.format(n)+'đ';
const dateTimeFormat = new Intl.DateTimeFormat('vi-VN',{
  day:'numeric',month:'numeric',year:'numeric',
  hour:'2-digit',minute:'2-digit',hourCycle:'h23'
});
const date = value => {
  const timestamp = new Date(value);
  return Number.isNaN(timestamp.getTime())?timestamp.toString():dateTimeFormat.format(timestamp);
};
const messageClock = new Intl.DateTimeFormat('vi-VN',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function messageTime(value) {
  const sentAt=new Date(value);
  return value!=null&&Number.isFinite(sentAt.getTime())?messageClock.format(sentAt):'';
}
const card = () => el('section','live-card');
const title = t => el('h1','',t);
const primary = 'design-action primary';
const labels = {PENDING:'Chờ xác nhận',CONFIRMED:'Đã xác nhận',SHIPPING:'Đang giao',DELIVERED:'Đã nhận',
  PROCESSING:'Đang chuẩn bị hàng',AWAITING_RECEIPT:'Chờ xác nhận nhận hàng',CANCELLED:'Đã hủy',APPROVED:'Đã duyệt',REJECTED:'Đã từ chối',ACTIVE:'Đang hoạt động',SUSPENDED:'Cần bổ sung',
  PAYMENT:'Thanh toán',INCOME:'Thu nhập',REFUND:'Hoàn tiền',ADMIN_ADJUST:'Điều chỉnh số dư'};
let account=null, renderVersion=0, noticeTimer, nextAfterLogin=null;
const role = () => account?.role.toLowerCase();
function tell(text) {
  const notice=byId('notice');
  notice.textContent=text; notice.hidden=false;
  clearTimeout(noticeTimer); noticeTimer=setTimeout(()=>notice.hidden=true,5500);
}
async function api(path,method='GET',data,signal) {
  const multipart=data instanceof FormData;
  const res=await fetch('api/'+path,{method,headers:{...(!multipart?{'Content-Type':'application/json'}:{}),'X-UniGear-Action':'setup'},
    body:multipart||data===undefined?data:JSON.stringify(data),cache:'no-store',signal});
  const text=await res.text();
  let result;
  try { result=text?JSON.parse(text):null; } catch { result=null; }
  if(!res.ok) {
    const error=new Error(result?.details?.join(' · ') || 'Yêu cầu chưa thực hiện được. Vui lòng thử lại.');
    error.status=res.status; throw error;
  }
  return result;
}
function button(label,task,style='design-action') {
  const b=storeButton(label,async()=>{
    b.disabled=true;
    try { await task(); } catch(e) { tell(e.message); } finally { b.disabled=false; }
  },style);
  return b;
}
function field(name,label,type='text',value='') {
  const wrapper=el('label','',label), input=document.createElement('input');
  input.name=name; input.type=type; input.value=value; input.required=true;
  if(type==='password') { input.autocomplete='current-password'; }
  wrapper.append(input); return wrapper;
}
function submitForm(fields,label,handler,pendingLabel=label) {
  const form=el('form','live-form'), submit=el('button',primary,label), error=el('p','','');
  error.setAttribute('role','alert'); error.hidden=true; submit.type='submit';
  form.append(...fields,error,submit);
  form.onsubmit=async e=>{
    e.preventDefault(); if(submit.disabled) return;
    submit.disabled=true; submit.textContent=pendingLabel; error.hidden=true;
    try {await handler(Object.fromEntries(new FormData(form)));} catch(ex){error.textContent=ex.message;error.hidden=false;}
    finally {submit.disabled=false;submit.textContent=label;}
  };
  return form;
}
function selectField(name,label,options) {
  const node=el('label','',label), select=el('select'); select.name=name; select.required=true;
  for(const [v,t] of options) select.add(new Option(t,v));
  node.append(select); return node;
}
function picture(src,cls='thumb',alt='') {
  const img=el('img',cls); img.alt=alt;
  if(src){img.src=src;img.onerror=()=>img.hidden=true;} else img.hidden=true;
  return img;
}
function row(...children) {const r=el('div','live-row');r.append(...children);return r;}
function redirect(hash){ location.replace(hash); }
function redirectToLogin(key = 'customer') {
  nextAfterLogin = {key, hash: location.hash};
  redirect('#dang-nhap/' + key);
}
function requireBuyer() {
  if(!account){redirectToLogin();return false;}
  if(role()!=='customer'){tell('Chức năng này dành cho tài khoản người mua.');redirect('#quan-ly');return false;}
  return true;
}
async function login(page,key,mode) {
  const info=storeRoles.find(r=>r.key===key)||storeRoles[0], intro=el('aside','auth-intro');
  intro.append(link('UniGear','#bat-dau','auth-brand'),el('span','auth-badge','CÔNG NGHỆ CHO SINH VIÊN'),
    title('Kết nối góc học tập với thế giới công nghệ.'),el('p','auth-tagline','Mua sắm thông minh. Bán hàng dễ dàng.\nMột cộng đồng, nhiều lựa chọn.'),
    picture('assets/figma/auth-headphones.svg',''));
  page.className='live-login';
  const panel=el('section','auth-fields');
  const signup=mode!=='login', seller=key==='seller', registration=mode==='signup';
  const caption=mode==='setup'?'Thiết lập quản trị viên':signup?(seller?'Đăng ký mở shop':'Tạo tài khoản Customer'):info.title;
  panel.append(el('h2','',caption),el('p','auth-description',registration
    ? (seller?'Tạo tài khoản SELLER và một cửa hàng • Cần Admin phê duyệt':'Bắt đầu tìm phụ kiện công nghệ phù hợp với bạn')
    : info.detail));
  const fields=[field('email','Email','email'),field('password','Mật khẩu','password')];
  if(signup){
    fields[1].querySelector('input').autocomplete='new-password';fields[1].querySelector('input').minLength=6;
    fields.unshift(field('fullName',registration?'Họ tên':'Họ và tên'));fields.push(field('phone',registration?'Điện thoại':'Số điện thoại','tel'));
    if(seller) {
      fields.push(field('shop','Tên shop'),field('address','Địa chỉ shop'));
      for(const [key,label,max] of [['description','Mô tả',1000],['commitment','Cam kết',500],['province','Tỉnh/thành',100],['category','Ngành hàng',150]]){
        const input=field(key,label);
        input.querySelector('input').maxLength=max;
        fields.push(input);
      }
    }
    if(registration && !seller){
      const confirmation=field('confirmPassword','Xác nhận mật khẩu','password');
      confirmation.querySelector('input').autocomplete='new-password';
      const password=fields[2].querySelector('input');
      password.minLength=8;password.placeholder='Tối thiểu 8 ký tự';
      confirmation.querySelector('input').placeholder='Nhập lại mật khẩu';
      const fixedRole=field('role','Vai trò cố định','text','CUSTOMER');
      fixedRole.querySelector('input').readOnly=true;
      fields.push(confirmation,fixedRole);
      [fields[2],fields[3]]=[fields[3],fields[2]];
    }
  }
  const form=submitForm(fields,registration?(seller?'Gửi yêu cầu mở shop':'Tạo tài khoản'):signup?caption:'Đăng nhập',async data=>{
    if(signup){
      if(registration && !seller && data.password!==data.confirmPassword) throw Error('Mật khẩu xác nhận không khớp.');
      const body={fullName:data.fullName,password:data.password,email:data.email,phone:data.phone};
      if(mode==='setup') await api('local/setup','POST',body);
      else if(seller) {
        const {phone,shop,address,description,commitment,province,category}=data;
        await api('shop/seller','POST',{account:body,phone,name:shop,address,description,commitment,province,category});
      }
      else await api('users','POST',body);
    }
    const signal=AbortSignal.timeout(10000);
    try {
      await api('sessions?role='+info.key,'POST',{email:data.email,password:data.password},signal);
      account=await api('sessions','GET',undefined,signal);
    } catch(error) {
      if(signal.aborted) throw Error('Máy chủ đăng nhập chưa phản hồi. Vui lòng thử lại.');
      if(error.status===401) throw Error('Email hoặc mật khẩu chưa đúng.');
      if(error.status===403&&error.message==='User is disabled'){
        redirect('#tai-khoan-vo-hieu/'+info.key);
        return;
      }
      throw error;
    }
    const key = role();
    const home = {customer: '#san-pham', seller: '#ho-so-mo-shop', admin: '#quan-ly'};
    const destination = nextAfterLogin?.key === key ? nextAfterLogin.hash : home[key];
    nextAfterLogin = null;
    redirect(destination || home[key]);
  }, signup ? 'Đang gửi…' : 'Đang đăng nhập…');
  if(registration){
    page.className='live-registration auth-paper';
    panel.className='registration-panel';
    if(!seller) panel.append(el('p','auth-role-notice','Ví UniGear được tạo với số dư 0đ. Quản trị viên có thể cấp số dư cho ví.'));
    groupRegistrationFields(form,fields);
    form.append(link(seller?'Quay lại đăng nhập':'Đã có tài khoản','#dang-nhap/'+info.key));
    panel.append(form);
    page.append(panel);
    return;
  }
  panel.append(form);
  if(!signup){
    panel.append(link('Quên mật khẩu',key==='customer'?'#khoi-phuc':'#khoi-phuc?role='+key));
    if(key==='admin'){
      const local=await fetch('api/local/setup');
      if(local.ok && await local.json()) panel.append(link('Thiết lập quản trị viên','#thiet-lap/admin'));
    } else {
      if(!seller) panel.append(el('p','auth-account-prompt','Chưa có tài khoản?'),link('Tạo tài khoản mua hàng','#dang-ky/customer'));
      panel.append(link('Đăng ký mở shop','#dang-ky/seller'));
      if(seller){
        const statuses=el('div','auth-status-links');
        statuses.append(link('Hồ sơ chờ duyệt','#ho-so-mo-shop?status=pending'),
          link('Hồ sơ cần bổ sung','#ho-so-mo-shop?status=revision'));
        panel.append(statuses);
      }
    }
  } else panel.append(link('Đã có tài khoản? Đăng nhập','#dang-nhap/'+info.key));
  if(!signup) panel.append(el('p','auth-role-notice','Tài khoản có một vai trò cố định từ khi tạo. Đăng nhập sẽ mở đúng không gian của tài khoản.'));
  panel.append(link('Về trang bắt đầu','#bat-dau',signup?'design-action':'design-action auth-back'));page.append(intro,panel);
}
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
    filters.open=wideHome||(mobile&&query.get('filters')==='open');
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
    const fields=mobile||wideHome?[categoryFilter,chooseShop,min,max,stockFilter,ratingFilter,filterSort]:shopId?[min,max]:[chooseShop,min,max];
    const filterForm=submitForm(fields,mobile||wideHome?'Áp dụng bộ lọc':'Áp dụng',async d=>{
      if(d.min&&d.max&&Number(d.min)>Number(d.max))throw Error('Giá đến phải lớn hơn hoặc bằng giá từ.');
      const params=new URLSearchParams(query);for(const [key,value] of Object.entries(d)){if(value)params.set(key,value);else params.delete(key);}
      params.delete('filters');
      location.hash=(shopId?'shop/'+shopId:'catalog')+'?'+params;
    });
    if(mobile)filterForm.append(button('Quay lại',()=>{filters.open=false;}));
    if(wideHome)filterForm.append(link('Đặt lại','#catalog'));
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
    tools.append(filters,sortField);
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
async function product(page,id,query) {
  const requestedVariant=query.get('variant'),from=query.get('from')||'';
  const returnTo=/^#(?:catalog|san-pham|shop\/\d+)(?:\?|$)/.test(from)?from:'#catalog';
  const p=await api('products/'+id);
  api('shop/products/'+id+'/view','POST',{}).catch(()=>{});
  page.classList.add('buyer-product');
  const shop=await api('stores/'+p.storeId), photo=picture(p.thumbnailUrl,'detail-image',p.name),
    panel=card(), columns=el('div','live-columns'), amount=el('strong','design-price'), stock=el('p','product-media-stock');
  const mediaVariant=el('p','store-catalog-note'), stockDetail=el('small','store-catalog-note');
  const variant=selectField('variant','Phân loại',p.variants.map(v=>[v.variantId,v.name]));
  const select=variant.querySelector('select'), quantity=field('quantity','Số lượng','number',1);
  quantity.querySelector('input').min=1;
  const requested=p.variants.find(v=>[String(v.variantId),v.name.replaceAll(' / ',' • ')].includes(requestedVariant));
  if(requested)select.value=requested.variantId;
  const picker=productOptionPicker(p.variants, value=>{
    select.value=value;
    select.onchange();
  });
  if(picker)variant.hidden=true;
  const selection=el('strong'), variantSummary=el('div','product-selection');
  variantSummary.append(selection,stockDetail);
  const stockNotice=el('p','rating-notice','Loại đang chọn đã hết hàng. Bạn có thể chọn màu hoặc đầu kết nối khác.');
  const form=submitForm([el('small','store-catalog-note','Giá bán'),amount,variant,...(picker?[picker.element]:[]),variantSummary,stockNotice,quantity],'Thêm vào giỏ',async d=>{
    if(!requireBuyer())return;
    await api('shop/cart/'+d.variant,'PUT',{quantity:Number(d.quantity),selected:true,add:true});
    location.hash='gio-hang';
  });
  function update(){const v=p.variants.find(x=>String(x.variantId)===select.value);
    amount.textContent=currency(v?.price||0);stock.textContent=v?.stock?'CÒN HÀNG':'TẠM HẾT HÀNG';
    selection.textContent=v?'Đã chọn: '+v.name.replaceAll(' / ',' • '):'Chưa có phân loại';
    mediaVariant.textContent=v?.name.replace(' / ',' • ')||'';
    stockDetail.textContent=v?[v.sku?'Mã loại: '+v.sku:'','Tồn kho: '+v.stock].filter(Boolean).join(' | '):'';
    stock.dataset.available=String(Boolean(v?.stock));
    picker?.update(select.value);
    const src=productVariantImage(p.name,v,p.thumbnailUrl);
    photo.hidden=!src;
    if(src)photo.src=src;
    photo.alt=v?p.name+' · '+v.name:p.name;
    const input=quantity.querySelector('input'),add=form.querySelector('button[type=submit]');
    stockNotice.hidden=Boolean(v?.stock);
    input.max=v?.stock||0;
    input.disabled=!v?.stock;
    if(v?.stock&&input.valueAsNumber>v.stock)input.value=v.stock;
    add.disabled=!v?.stock;
    add.textContent=v?.stock?'Thêm vào giỏ':'Tạm hết hàng';
  }
  select.onchange=()=>{
    const destination=new URLSearchParams(query);
    destination.set('variant',select.value);
    history.replaceState(history.state,'','#p/'+id+'?'+destination);
    update();
  };
  update();
  panel.append(el('h2','',p.name),el('p','store-catalog-note',p.description),form);
  if(!account||role()==='customer'){
    let saved=account&&(await api('shop/saved-products')).includes(p.productId);
    const label=()=>saved?'Bỏ lưu sản phẩm':'Lưu sản phẩm';
    const save=button(label(),async()=>{
      if(!requireBuyer())return;
      await api('shop/saved-products/'+p.productId,saved?'DELETE':'PUT');
      saved=!saved;
      save.textContent=label();
    });
    panel.append(save);
  }
  if(!account||role()==='customer'){
    const actions=el('div','store-actions');
    actions.append(form.querySelector('button[type=submit]'),button('Chat với shop',async()=>{
      if(requireBuyer()) location.hash='tin-nhan/'+(await api('shop/stores/'+shop.storeId+'/room','POST',{})).id;
    }));
    form.append(actions);
  }
  const media=card();
  media.append(el('h2','','Ảnh đang chọn'),photo,mediaVariant,stock);
  columns.classList.add('product-detail-columns');
  columns.append(media,panel);
  const ratings=await api('shop/products/'+id+'/ratings').catch(()=>null);
  const byline=el('p','store-catalog-note');
  byline.append(link(shop.name,'#shop/'+shop.storeId,'product-shop-link'));
  if(ratings?.length)byline.append(' • ★ '+(ratings.reduce((sum,r)=>sum+Number(r.rating),0)/ratings.length).toFixed(1)+' • '+ratings.length+' đánh giá');
  const description=card();
  description.append(el('h2','','Mô tả sản phẩm'),el('p','store-catalog-note',[
    'Cửa hàng: '+shop.name,p.categoryName?'Danh mục: '+p.categoryName:'',p.description
  ].filter(Boolean).join(' • ')));
  page.append(title(p.name),byline,columns,description);
  if(ratings?.length)page.append(managementTable(ratings,[
    ['Khách hàng',rating=>rating.customer_name||'Khách đã mua'],
    ['Đánh giá',rating=>'★ '+rating.rating+(rating.comment?' · '+rating.comment:'')]
  ],[],null,false));
  else page.append(el('p','store-catalog-note',ratings?'Chưa có đánh giá.':'Chưa tải được đánh giá.'));
  page.append(link('Khám phá sản phẩm',returnTo));
}
const lineTotal=l=>l.price*l.quantity;
function paymentIssue(page,kind,message,productName) {
  const balance=kind==='balance';
  const actions=el('div','store-actions');
  actions.append(link(balance?'Quay lại giỏ':'Cập nhật giỏ','#gio-hang',primary),
    link(balance?'Xem ví':'Chọn loại sản phẩm khác',balance?'#vi':productName?'#catalog?'+new URLSearchParams({q:productName}):'#catalog'));
  const notice=el('p','payment-case-notice',message);
  notice.setAttribute('role','status');
  page.replaceChildren(title(balance?'Ví chưa đủ số dư':'Có sản phẩm vừa hết hàng'),
    el('p','store-catalog-note',balance?'Thanh toán chưa thực hiện.':'Kiểm tra lại số lượng trong giỏ trước khi thanh toán.'),notice);
  if(balance){
    const help=card();
    help.append(el('h2','','Bạn có thể làm gì?'),
      el('p','store-catalog-note','Giảm số lượng đã chọn trong giỏ hoặc liên hệ quản trị viên để điều chỉnh số dư ví.'));
    page.append(help);
  }
  page.append(actions);
}

function mobileCart(page,lines,selected,subtotal,fees) {
  page.classList.add('live-mobile-cart');
  page.querySelector('h1').textContent='Giỏ hàng';
  const stores=new Map();
  for(const line of lines){
    if(!stores.has(line.shop))stores.set(line.shop,[]);
    stores.get(line.shop).push(line);
  }
  for(const items of stores.values()){
    const section=card(), heading=el('h2'), label=el('label'), checkbox=el('input');
    checkbox.type='checkbox';
    checkbox.checked=items.every(line=>line.selected);
    checkbox.indeterminate=!checkbox.checked&&items.some(line=>line.selected);
    label.append(checkbox,items[0].shopName);
    heading.append(label);section.append(heading);
    checkbox.onchange=async()=>{
      const checked=checkbox.checked;
      checkbox.disabled=true;
      try{
        for(const line of items.filter(item=>item.selected!==checked)){
          await api('shop/cart/'+line.variant,'PUT',{quantity:line.quantity,selected:checked});
        }
      }catch(error){tell(error.message);}
      await render();
    };
    for(const line of items){
      const item=el('div','mobile-cart-line');
      const details=el('div','mobile-cart-line-details');
      details.append(el('strong','',line.name),el('p','','Loại: '+line.option),
        el('p','',currency(line.price)+' × '+line.quantity),
        el('strong','mobile-cart-line-total','Thành tiền: '+currency(lineTotal(line))));
      const quantity=field('quantity','Số lượng','number',line.quantity);
      const input=quantity.querySelector('input');
      input.min=1;input.max=Math.max(1,line.stock);
      input.setAttribute('aria-label','Số lượng '+line.name+' · '+line.option);
      input.onchange=async()=>{
        if(!input.reportValidity()){input.value=line.quantity;return;}
        input.disabled=true;
        try{
          await api('shop/cart/'+line.variant,'PUT',{quantity:Number(input.value),selected:line.selected});
          await render();
        }catch(error){input.disabled=false;input.value=line.quantity;tell(error.message);}
      };
      item.append(el('div','mobile-cart-product'));
      item.firstElementChild.append(picture(line.image,'',line.name),details);
      item.append(quantity);
      section.append(item);
    }
    page.append(section);
  }
  const summary=card();
  summary.append(row(el('span','','Tiền hàng đã chọn'),el('strong','',currency(subtotal))),
    row(el('span','','Phí giao hàng'),el('strong','',currency([...fees.values()].reduce((sum,fee)=>sum+fee,0)))));
  const actions=el('div','store-actions');
  if(selected.length)actions.append(link('Tiếp tục thanh toán','#thanh-toan',primary),
    button('Xóa dòng đã chọn',()=>confirmCartRemoval(page,selected)));
  actions.append(link('Tiếp tục mua','#catalog'));
  page.append(summary,actions);
}

async function cartPage(page,checkout) {
  if(!requireBuyer())return;
  page.classList.add(checkout?'buyer-checkout':'buyer-cart');
  if(checkout&&sessionStorage.getItem(checkoutKey())){redirect('#kiem-tra-thanh-toan');return;}
  const lines=await api('shop/cart'),selected=lines.filter(l=>l.selected), subtotal=selected.reduce((s,l)=>s+lineTotal(l),0);
  const fees=new Map(selected.map(l=>[l.shop,Number(l.shipping)]));
  page.append(title(checkout?'Thanh toán bằng ví UniGear':'Giỏ hàng của bạn'));
  if(checkout&&!selected.length){redirect(lines.length?'#gio-hang':'#san-pham');return;}
  const unavailable=checkout&&selected.find(line=>line.quantity>line.stock);
  if(unavailable){
    paymentIssue(page,'stock',unavailable.name+' · '+unavailable.option+
      ' còn '+unavailable.stock+' sản phẩm, bạn đã chọn '+unavailable.quantity+'.',unavailable.name);
    return;
  }
  if(!lines.length){page.append(el('p','','Chưa có sản phẩm được chọn.'),link('Khám phá cửa hàng','#san-pham'));return;}
  if(!checkout){
    if(matchMedia('(max-width:480px)').matches){mobileCart(page,lines,selected,subtotal,fees);return;}
    page.append(el('p','store-catalog-note','Chỉnh số lượng hoặc chọn món muốn thanh toán. Món chưa chọn vẫn ở trong giỏ.'));
    const frame=el('div','table-scroll'),table=el('table','management-table cart-table');
    const headings=el('thead'),header=el('tr'),body=el('tbody');
    for(const label of ['Sản phẩm','Shop','Đơn giá × SL','Thành tiền']) header.append(el('th','',label));
    headings.append(header);table.append(headings,body);frame.append(table);
    for(const l of lines){
      const entry=el('tr'), item=el('td'), shop=el('td','',l.shopName);
      const controls=el('td'), amount=el('td','',currency(lineTotal(l)));
      async function change(quantity,selected){
        await api('shop/cart/'+l.variant,'PUT',{quantity,selected});
        await render();
      }
      const check=el('input');
      check.type='checkbox';check.checked=l.selected;check.setAttribute('aria-label','Chọn '+l.name);
      check.onchange=()=>change(l.quantity,check.checked).catch(e=>{check.checked=l.selected;tell(e.message);});
      const info=el('div','cart-item');
      const labels=el('div');
      labels.append(el('strong','',l.name),el('small','',l.option));
      info.append(check,picture(l.image),labels);
      item.append(info);
      const n=field('quantity','Số lượng','number',l.quantity), input=n.querySelector('input');
      input.min=1;input.max=l.stock;input.setAttribute('aria-label','Số lượng '+l.name);
      input.onchange=()=>change(Number(input.value),l.selected).catch(e=>{input.value=l.quantity;tell(e.message);});
      controls.append(el('span','',currency(l.price)+' / sản phẩm'),n);
      amount.append(button('Xóa',()=>change(0,false)));
      entry.append(item,shop,controls,amount);
      body.append(entry);
    }
    const summary=card();
    summary.append(el('h2','','Tóm tắt giỏ đã chọn'),
      row(el('span','','Tiền hàng'),el('strong','',currency(subtotal))),
      row(el('span','','Số shop'),el('strong','',fees.size+' shop')),
      row(el('span','','Phí giao theo từng shop'),el('strong','','Tính ở bước tiếp theo')));
    const actions=el('div','store-actions');
    if(selected.length){
      const count=selected.reduce((sum,line)=>sum+line.quantity,0);
      actions.append(link('Thanh toán ('+count+' sản phẩm)','#thanh-toan',primary),
        button('Xóa dòng đã chọn',()=>confirmCartRemoval(page,selected),'design-action buyer-remove'));
    }
    actions.append(link('Tiếp tục mua','#catalog'));
    page.append(frame,summary,actions);
    return;
  }
  const [wallet,addresses]=await Promise.all([api('shop/wallet'),api('shop/addresses')]);
  const quote=await api('shop/quote','POST');
  if(Number(wallet.balance)<Number(quote.total)){
    paymentIssue(page,'balance','Bạn cần '+currency(quote.total)+
      ', ví hiện có '+currency(wallet.balance)+'. Còn thiếu '+currency(quote.total-wallet.balance)+'.');
    return;
  }
  page.append(el('p','store-catalog-note','Một lần thanh toán. Đơn hàng và phí giao được tính theo từng shop.'));
  const shops=quote.groups.map(group=>{
    const summary=card();
    const items=selected.filter(line=>String(line.shop)===String(group.shop));
    summary.append(el('h2','',group.name+(items.length===1?' • '+items[0].quantity+' × '+items[0].name+' / '+items[0].option:'')));
    if(items.length>1)for(const line of items)summary.append(el('p','store-catalog-note',line.quantity+' × '+line.name+' · '+line.option));
    summary.append(row(el('span','','Tiền hàng'),el('strong','',currency(group.subtotal))),
      row(el('span','','Phí giao của shop'),el('strong','',currency(group.shipping))),
      row(el('span','','Tổng đơn '+group.name),el('strong','design-price',currency(group.total))));
    return summary;
  });
  const preview=card();
  const difference=wallet.balance-quote.total;
  preview.append(el('h2','','Ví UniGear'),
    row(el('span','','Số dư khả dụng'),el('strong','',currency(wallet.balance))),
    row(el('span','','Tổng thanh toán'),el('strong','design-price',currency(quote.total))),
    row(el('span','',difference>=0?'Số dư sau thanh toán':'Còn thiếu'),el('strong','',currency(Math.abs(difference)))));
  const name=field('name','Người nhận','text',account.name), phone=field('phone','Số điện thoại','tel',account.phone||'');
  const address=field('address','Địa chỉ giao hàng');
  const fields=[name,phone];
  const defaultAddress=addresses.find(a=>a.is_default);
  if(addresses.length){const select=selectField('saved','Chọn địa chỉ',[['new','Nhập địa chỉ'],...addresses.map(a=>[a.address_id,[a.detail,a.ward,a.district,a.province].join(', ')])]);
    const input=select.querySelector('select');
    input.onchange=()=>address.querySelector('input').value=input.value==='new'?'':input.selectedOptions[0].text;
    if(defaultAddress){input.value=defaultAddress.address_id;input.onchange();}
    fields.push(select);}
  fields.push(address);
  const form=submitForm(fields,'Xác nhận thanh toán',async data=>{
    const key=checkoutKey();
    if(sessionStorage.getItem(key)){redirect('#kiem-tra-thanh-toan');return;}
    const attempt={name:data.name,phone:data.phone,address:data.address,requestId:crypto.randomUUID(),quoteToken:quote.token};
    sessionStorage.setItem(key,JSON.stringify(attempt));
    try { finishCheckout(await api('shop/checkout','POST',attempt)); }
    catch(error) {
      if(error.status===401||!error.status||error.status>=500){redirect('#kiem-tra-thanh-toan');return;}
      sessionStorage.removeItem(key);
      if(error.status===409){
        const latest=await api('shop/cart');
        const unavailable=latest.find(line=>line.selected&&line.quantity>line.stock);
        if(unavailable){paymentIssue(page,'stock',error.message,unavailable.name);return;}
      }
      throw error;
    }
  });
  form.classList.add('checkout-form');
  const delivery=card();
  const addressSummary=el('p','store-catalog-note');
  const editor=el('details','checkout-address-editor');
  editor.append(el('summary','design-action','Thay đổi địa chỉ'),...fields);
  editor.open=!defaultAddress||!account.phone;
  function updateAddressSummary(){
    addressSummary.textContent=fields.map(field=>field.querySelector('input')?.value).filter(Boolean).join(' • ');
  }
  editor.addEventListener('input',updateAddressSummary);
  editor.addEventListener('change',updateAddressSummary);
  editor.addEventListener('invalid',()=>{editor.open=true;},true);
  updateAddressSummary();
  delivery.append(el('h2','','Địa chỉ nhận hàng'),addressSummary,editor);
  form.prepend(delivery,...shops,preview);
  form.append(link('Quay lại giỏ hàng','#gio-hang'));
  page.append(form);
}
function checkoutKey(){return 'unigear-checkout:'+account.id;}
function finishCheckout(receipt){
  sessionStorage.removeItem(checkoutKey());
  redirect('#dat-hang/'+receipt.orders);
}
async function checkoutStatus(page){
  if(location.hash.includes('?from=scenarios')&&(!account||role()!=='customer'||!sessionStorage.getItem(checkoutKey()))){
    const state=card(), actions=el('div','store-actions');
    state.append(el('h2','','Trạng thái'),el('p','','Hiện chưa có lần thanh toán cần xác minh.'));
    actions.append(link('Mở thanh toán','#thanh-toan',primary),link('Về danh sách đơn','#don-hang'));
    page.append(title('Đang kiểm tra kết quả thanh toán'),
      el('p','store-catalog-note','Kết nối bị gián đoạn có thể khiến kết quả chưa được xác nhận.'),
      el('p','remove-confirmation-note','Khi có giao dịch đang chờ, hệ thống sẽ tra lại kết quả lần thanh toán đó.'),state,actions);
    return;
  }
  if(!requireBuyer())return;
  const attempt=JSON.parse(sessionStorage.getItem(checkoutKey())||'null');
  if(!attempt){redirect(location.hash.includes('?from=scenarios')?'#thanh-toan':'#don-hang');return;}
  page.classList.add('checkout-status-page');
  page.append(title('Đang kiểm tra kết quả thanh toán'),
    el('p','store-catalog-note','Kết quả thanh toán chưa được xác nhận.'));
  const notice=el('p','remove-confirmation-note','Hãy dùng lại lần thanh toán này để kiểm tra đúng kết quả đã ghi nhận.');
  const frame=card();
  const status=el('p','','Đang xác minh giao dịch…');
  status.setAttribute('role','status');
  frame.append(el('h2','','Trạng thái'),el('p','store-catalog-note','Mã lần thanh toán '+attempt.requestId),status);
  let checking=false;
  const stillHere=()=>location.hash.split('?')[0]==='#kiem-tra-thanh-toan'&&sessionStorage.getItem(checkoutKey())!==null;
  const retry=button('Thử lại lần thanh toán này',async()=>{
    try {finishCheckout(await api('shop/checkout','POST',attempt));}
    catch(error){
      if(error.status&&error.status!==401&&error.status<500){
        sessionStorage.removeItem(checkoutKey());
        retry.hidden=true;
        status.textContent=error.message;
        page.append(link('Quay lại giỏ hàng','#gio-hang'));
      } else throw error;
    }
  });
  retry.hidden=true;
  const check=async()=>{
    if(checking||!stillHere())return;
    checking=true;
    checkButton.disabled=true;
    retry.disabled=true;
    try {
      const receipt=await api('shop/checkout/'+attempt.requestId);
      if(!stillHere())return;
      if(receipt.orders){finishCheckout(receipt);return;}
      status.textContent='Chưa có kết quả. Bạn có thể thử lại lần thanh toán này.';
      retry.hidden=false;
    } catch {status.textContent='Chưa kết nối được. Vui lòng kiểm tra lại khi có mạng.';}
    finally {
      checking=false;
      checkButton.disabled=false;
      retry.disabled=false;
    }
  };
  const checkButton=button('Kết nối lại / kiểm tra',check,primary);
  const actions=el('div','store-actions');
  actions.append(checkButton,retry,link('Về danh sách đơn','#don-hang'));
  page.append(notice,frame,actions);
  window.addEventListener('online',()=>{if(location.hash==='#kiem-tra-thanh-toan')check();},{once:true});
  await check();
}
function orderRating(page,order,item,initialStars) {
  page.replaceChildren(title('Chấm sao sản phẩm'),
    el('p','store-catalog-note','UG'+order.order_id+' · '+item.name),
    el('p','rating-notice','Chọn từ 1 đến 5 sao cho sản phẩm bạn đã nhận. Mỗi dòng hàng được chấm một lần.'));
  const buttons=el('div','product-option-buttons rating-options');
  buttons.setAttribute('role','group');
  buttons.setAttribute('aria-label','Số sao');
  const result=el('p','store-catalog-note');
  result.setAttribute('aria-live','polite');
  const descriptions=['Rất chưa hài lòng','Chưa hài lòng','Bình thường','Hài lòng','Rất hài lòng'];
  let stars=/^[1-5]$/.test(initialStars)?Number(initialStars):5;
  function update(){
    result.textContent=stars+' / 5 · '+descriptions[stars-1];
    for(const [index,option] of Array.from(buttons.children).entries()){
      option.classList.toggle('rating-filled',index<stars);
      option.setAttribute('aria-pressed',String(index+1===stars));
    }
  }
  for(let value=1;value<=5;value++){
    const option=storeButton('★',()=>{stars=value;update();});
    option.setAttribute('aria-label',value+' sao');
    buttons.append(option);
  }
  update();
  const comment=field('comment','Nhận xét');
  comment.querySelector('input').required=false;
  const form=submitForm([comment],'Gửi đánh giá',async data=>{
    await api('shop/reviews/'+item.order_item_id,'POST',{stars,comment:data.comment});
    const result=card(), next=el('div','store-actions');
    result.append(el('h2','',account.name+' • Đã mua hàng'),
      el('p','store-catalog-note','Điểm sao của bạn đã được ghi nhận cho sản phẩm này.'));
    const products=await api('products').catch(()=>[]);
    const product=products.find(product=>product.productId===item.product_id)||
      products.find(product=>product.name===item.name&&product.thumbnailUrl===item.image);
    next.append(link(product?'Về chi tiết sản phẩm':'Tìm sản phẩm',
      product?'#p/'+product.productId:'#catalog?'+new URLSearchParams({q:item.name}),primary),
      link('Đơn đã nhận','#order/'+order.order_id));
    page.replaceChildren(title('Đã gửi điểm đánh giá'),
      el('p','store-catalog-note','UG'+order.order_id+' • '+item.name),result,next);
  });
  const panel=card(),actions=el('div','store-actions'),commentPanel=el('details');
  commentPanel.append(el('summary','','Thêm nhận xét'),comment);
  form.prepend(commentPanel);
  actions.append(form.querySelector('button[type=submit]'),link('Quay lại đơn','#order/'+order.order_id));
  form.append(actions);
  panel.append(el('h2','','Bạn đánh giá sản phẩm này thế nào?'),buttons,result);
  page.append(panel,form);
}

function orderClaim(page,order) {
  const id=order.order_id;
  page.replaceChildren(title('Gửi khiếu nại giao dịch'),
    el('p','store-catalog-note','UG'+id+' · '+order.shop),
    el('p','auth-role-notice','Quản trị viên sẽ xem xét yêu cầu. Số dư ví cập nhật sau khi yêu cầu hoàn tiền được duyệt.'));
  const orderField=field('order','Mã đơn','text','UG'+id);
  orderField.querySelector('input').readOnly=true;
  const amount=field('amount','Số tiền yêu cầu hoàn (đ)','number');
  amount.querySelector('input').min=1;
  const subject=field('subject','Chủ đề','text','Yêu cầu hoàn tiền');
  subject.querySelector('input').readOnly=true;
  const fields=[orderField,subject,field('reason','Mô tả'),amount];
  const form=submitForm(fields,'Gửi khiếu nại',async data=>{
    await api('shop/claims/'+id,'POST',{reason:data.reason,amount:data.amount});
    const claims=await api('shop/claims');
    const created=claims.find(claim=>String(claim.order_id)===String(id));
    location.hash='don-hang?tab=claims'+(created?'&claim='+created.complaint_id:'');
  });
  groupRegistrationFields(form,fields);
  form.append(link('Quay lại đơn','#order/'+id));
  const panel=el('section','registration-panel buyer-claim-form');
  panel.append(form);
  page.append(panel);
}
function buyerOrderItem(item){
  const entry=el('div','buyer-order-item'),description=el('div');
  description.append(el('strong','',item.name),el('small','',item.variant),
    el('small','','Số lượng: '+item.quantity));
  entry.append(picture(item.image),description,el('strong','',currency(item.price)));
  return entry;
}
function buyerClaims(page,claims,groups){
  if(!claims.length){page.append(el('p','','Chưa có khiếu nại.'));return;}
  for(const claim of claims){
    const items=groups.get(claim.order_id)||[];
    const box=el('section','live-card live-order buyer-order-card'),header=el('header');
    const status=el('strong','buyer-order-status',claim.status==='PENDING'?'Chờ Admin duyệt':labels[claim.status]||claim.status);
    status.dataset.status=claim.status;
    header.append(el('h2','',items[0]?.shop||'Đơn UG'+claim.order_id),
      el('small','','UG'+claim.order_id+' · '+claimCode(claim.complaint_id)),status);
    box.append(header,...items.map(buyerOrderItem));
    const footer=el('div','buyer-order-footer');
    footer.append(el('small','buyer-claim-amount',claim.requested==null?'':('Yêu cầu hoàn: '+currency(claim.requested))),
      link('Xem yêu cầu','#don-hang?tab=claims&claim='+claim.complaint_id,primary));
    box.append(footer);
    page.append(box);
  }
}
async function ordersPage(page,filter='all',onlyId,reviewId,view,claimId,store,initialStars) {
  const [data,claims]=await Promise.all([api('shop/orders'),api('shop/claims')]);
  const buyerDetail=role()==='customer'&&Boolean(onlyId);
  const buyerList=role()==='customer'&&!onlyId;
  const tabs=el('nav',buyerList?'live-tabs buyer-order-tabs':'live-tabs'), home=role()==='customer'?'#don-hang':'#quan-ly/don-hang';
  tabs.setAttribute('aria-label','Trạng thái đơn hàng');
  if(onlyId) page.append(link('Về danh sách đơn hàng',home));
  const heading=title(buyerDetail?'Chi tiết đơn UG'+onlyId:onlyId?'Chi tiết đơn hàng':role()==='admin'?'Đơn hàng toàn sàn':role()==='seller'?'Đơn hàng của shop':'Đơn hàng của tôi');
  const orderCount=el('small','store-catalog-note');
  if(buyerList){
    const orderHeading=el('header','buyer-order-heading');
    orderHeading.append(heading,orderCount);
    page.append(orderHeading);
  }else page.append(heading);
  const options=[['all','Tất cả'],['pending','Chờ xác nhận'],['shipping','Đang giao'],['received','Đã nhận'],['cancelled','Đã hủy'],['claims','Khiếu nại']];
  if(!onlyId) {for(const [id,label] of options){const a=link(label,home+'?tab='+id+(store?'&store='+store.store_id:''));if(id===filter)a.setAttribute('aria-current','page');tabs.append(a);}page.append(tabs);}
  const groups=new Map();
  for(const line of data){
    if(store&&(line.store_id==null?line.shop!==store.name:String(line.store_id)!==String(store.store_id)))continue;
    if(!groups.has(line.order_id))groups.set(line.order_id,[]);
    groups.get(line.order_id).push(line);
  }
  if(filter==='claims'){
    if(role()==='customer'){
      orderCount.textContent=claims.length?claims.length+(claims.every(item=>item.status==='PENDING')?' yêu cầu chờ Admin duyệt':' khiếu nại'):'';
      const claim=claims.find(item=>String(item.complaint_id)===claimId);
      if(claim)claimDetails(page,claim,groups.get(claim.order_id)?.[0]);
      else buyerClaims(page,claims,groups);
    }else claimList(page,store?claims.filter(claim=>groups.has(claim.order_id)):claims);
    return;
  }
  let count=0;
  for(const [id,items] of groups){
    const o=items[0],st=o.status,waiting=st==='PENDING'&&o.cancel_reason;
    if(onlyId?String(id)!==onlyId:!(filter==='all'?st!=='CANCELLED':filter==='pending'?st==='PENDING':filter==='shipping'?['SHIPPING','CONFIRMED'].includes(st):filter==='received'?st==='DELIVERED':filter==='cancelled'&&st==='CANCELLED'))continue;
    const reviewItem=role()==='customer'&&st==='DELIVERED'
      ? items.find(item=>String(item.order_item_id)===reviewId) : null;
    if(reviewItem){orderRating(page,o,reviewItem,initialStars);return;}
    const existingClaim=claims.find(claim=>String(claim.order_id)===String(id));
    if(buyerDetail&&view==='claim'&&st!=='CANCELLED'&&!existingClaim){
      orderClaim(page,o);
      return;
    }
    if(buyerDetail&&st==='SHIPPING'){
      heading.textContent='Đơn đang giao';
      page.append(el('p','store-catalog-note','UG'+id+' • '+o.shop+' • '+(labels[st]||st)));
      page.append(el('p','auth-role-notice','Chỉ xác nhận đã nhận khi bạn đã nhận được hàng.'));
    }else if(buyerDetail){
      if(st==='DELIVERED')heading.textContent='Đơn UG'+id+' đã nhận';
      page.append(el('p','store-catalog-note',[o.shop,labels[st]||st,date(o.created_at)].join(' • ')),
        el('p','auth-role-notice',st==='DELIVERED'?'Đã xác nhận nhận hàng. Bạn có thể chấm sao hoặc liên hệ shop khi cần hỗ trợ.':
          'Đơn được thanh toán bằng ví. Hãy gửi khiếu nại nếu cần quản trị viên xem xét.'));
    }
    count++;
    const c=card();c.classList.add('live-order');
    const head=el('header');head.append(el('h2','',o.shop),el('small','','Mã đơn UG'+id+' · '+date(o.created_at)));
    const status=el('strong','',waiting?'Chờ xác nhận hủy':labels[o.phase||st]||st);
    if(buyerList){
      c.classList.add('buyer-order-card');
      status.className='buyer-order-status';
      status.dataset.status=st;
      head.append(status);
      c.append(head);
    }else if(buyerDetail){
      c.classList.add('buyer-order-detail');
      head.append(status);
      c.append(head,managementTable(items,[
        ['Sản phẩm tại thời điểm mua',item=>item.name],
        [st==='DELIVERED'?'Đã mua':'Phân loại / số lượng',item=>st==='DELIVERED'?item.quantity:item.variant+' × '+item.quantity],
        ['Đơn giá',item=>currency(item.price)],
        ['Tổng dòng',item=>currency(lineTotal(item))]
      ],[],null,false));
    }else c.append(head,status);
    const reviews=el('details','live-card');
    if(buyerDetail&&st==='DELIVERED') reviews.append(el('summary','design-action','Đánh giá sản phẩm'));
    for(const i of items){
      if(buyerList)c.append(buyerOrderItem(i));
      else if(!buyerDetail)c.append(row(picture(i.image),el('span','',i.name+' · '+i.variant+' × '+i.quantity),el('strong','',currency(lineTotal(i)))));
      if(onlyId && i.return_item && role()==='seller'){
        if(i.restocked_quantity==null){
          const qty=field('quantity','Số lượng có thể bán lại sau khi nhận hàng hoàn','number');
          const input=qty.querySelector('input');input.min=0;input.max=i.quantity;input.step=1;
          c.append(submitForm([qty],'Xác nhận đã kiểm tra hàng hoàn',async d=>{
            if(!confirm('Xác nhận shop đã nhận hàng và nhập lại kho '+d.quantity+' sản phẩm?'))return;
            await api('shop/returns/'+i.order_item_id+'/inspection','POST',{quantity:Number(d.quantity)});await render();
          }));
        }else c.append(el('small','','Đã kiểm tra hàng hoàn · Nhập lại kho '+i.restocked_quantity));
      }
      if(buyerDetail&&st==='DELIVERED'){
        reviews.append(link('Đánh giá '+i.name,'#order/'+id+'?review='+i.order_item_id));
      }
    }
    const total=currency(items.reduce((sum,line)=>sum+lineTotal(line),Number(o.shipping_fee)-Number(o.discount)));
    if(buyerList){
      const footer=el('div','buyer-order-footer');
      footer.append(el('small','','Phí giao '+currency(o.shipping_fee)),
        el('strong','design-price','Tổng thanh toán: '+total),
        link('Xem chi tiết','#order/'+id,primary));
      c.append(footer);
    }else if(!buyerDetail) c.append(el('h3','','Tổng thanh toán '+total));
    if(onlyId && st!=='CANCELLED'){
      const progress=el('ol','order-progress');
      for(const step of ['PENDING','CONFIRMED','PROCESSING','SHIPPING','DELIVERED']){
        const marker=el('li','',labels[step]);if(step===(o.phase==='PROCESSING'?o.phase:st))marker.setAttribute('aria-current','step');progress.append(marker);}
      if(buyerDetail){
        const timeline=card();
        timeline.append(el('h2','',st==='DELIVERED'?'Lịch sử đơn':st==='SHIPPING'?'Tiến trình giao hàng':'Tiến trình riêng của '+o.shop),progress);
        c.append(timeline);
      }else c.append(progress);
    }
    if(buyerDetail){
      const payment=card();
      payment.append(el('h2','',st==='DELIVERED'?'Thanh toán':st==='SHIPPING'?'Kiện hàng':'Thông tin đơn được lưu cố định'),
        el('p','',[o.recipient_name,o.phone,o.address].filter(Boolean).join(' · ')),
        row(el('span','','Tiền hàng'),el('strong','',currency(items.reduce((sum,line)=>sum+lineTotal(line),0)))),
        row(el('span','','Phí giao'),el('strong','',currency(o.shipping_fee))),
        row(el('span','','Tổng đã trả'),el('strong','design-price',total)));
      c.append(payment);
      if(st==='DELIVERED') c.append(reviews);
    }else if(onlyId)c.append(el('p','',o.recipient_name+' · '+o.phone+' · '+o.address));
    else if(!buyerList)c.append(link('Xem chi tiết','#order/'+id));
    const actions=el('div','store-actions');
    function action(label,code){actions.append(button(label,async()=>{await api('shop/orders/'+id,'POST',{action:code});await render();}));}
    if(role()==='customer'){
      if(st==='PENDING'&&!waiting)action('Yêu cầu hủy đơn','cancel');
      if(st==='SHIPPING')action('Tôi đã nhận hàng','receive');
      if(buyerDetail){
        actions.append(button('Chat với shop',async()=>{
          const storeId=o.store_id||(await api('stores')).find(store=>store.name===o.shop)?.storeId;
          if(!storeId)throw Error('Không tìm thấy cửa hàng của đơn này.');
          location.hash='tin-nhan/'+(await api('shop/stores/'+storeId+'/room','POST',{})).id;
        }));
        if(existingClaim) actions.append(link('Xem khiếu nại','#don-hang?tab=claims&claim='+existingClaim.complaint_id));
        else if(st!=='CANCELLED') actions.append(link('Khiếu nại / Yêu cầu hoàn','#order/'+id+'?view=claim'));
      }
    }
    if(role()==='seller'){
      if(st==='PENDING'&&!waiting)action('Xác nhận đơn','confirm');
      if(st==='CONFIRMED'&&!o.phase)action('Chuẩn bị đơn','prepare');
      if(st==='SHIPPING'&&!o.phase)action('Đã bàn giao hàng','handover');
      if(st==='CONFIRMED')action('Giao cho vận chuyển','ship');
    }
    if(role()==='admin' && onlyId && st!=='CANCELLED') {
      if(st==='SHIPPING')actions.append(button('Xác minh đã nhận hàng',async()=>{
        if(!confirm('Xác nhận khách đã nhận đơn UG'+id+' và chuyển tiền còn lại cho shop?'))return;
        await api('shop/orders/'+id,'POST',{action:'verify-receipt'});await render();
      }));
      const exception=el('details','live-card');
      exception.append(el('summary','','Hủy đơn ngoại lệ'),submitForm([field('reason','Lý do hủy')],'Xác nhận hủy',async d=>{
        confirmRemoval(page,{
          title:'Hủy đơn ngoại lệ?',detail:'Đơn UG'+id+' · '+d.reason,
          confirmLabel:'Xác nhận hủy',cancelLabel:'Quay lại',
          remove:async()=>{
            await api('shop/orders/'+id,'POST',{action:'exception-cancel',reason:d.reason});
            await render();
            tell('Đã hủy đơn ngoại lệ.');
          }
        });
      }));
      c.append(exception);
    }
    if(role()==='admin'&&waiting){action('Duyệt hủy đơn','approve');action('Từ chối hủy','decline');}
    c.append(actions);page.append(c);
  }
  if(buyerList)orderCount.textContent=count+' đơn hàng';
  if(!count)page.append(el('p','','Chưa có đơn hàng trong mục này.'));
}
function claimDetails(page,claim,order){
  const orderCode='UG'+claim.order_id;
  const code='CP-'+String(claim.complaint_id).padStart(4,'0');
  const pending=claim.status==='PENDING';
  const status=pending?'Chờ quản trị viên duyệt':claim.status==='APPROVED'?'Đã duyệt hoàn tiền':'Đã từ chối';
  const content=card(), result=card(), actions=el('div','store-actions');
  content.append(el('h2','','Nội dung của bạn'),el('p','',claim.reason),
    el('p','','Số tiền yêu cầu '+currency(claim.requested)));
  result.append(el('h2','',pending?'Tiến trình xử lý':'Kết luận'),el('p','',status));
  if(claim.status==='APPROVED') result.append(el('p','','Số tiền đã hoàn '+currency(claim.refunded)));
  if(pending&&order?.store_id)actions.append(button('Trao đổi với shop',async()=>{
    const room=await api('shop/stores/'+order.store_id+'/room','POST',{});
    location.hash='tin-nhan/'+room.id;
  }));
  if(claim.status==='APPROVED') actions.append(link('Mở Ví UniGear','#vi',primary));
  actions.append(link('Về đơn '+orderCode,'#order/'+claim.order_id));
  page.replaceChildren(title('Khiếu nại '+code),
    el('p','store-catalog-note',orderCode+' • '+status));
  if(pending)page.append(content);
  page.append(result,actions);
}
function claimList(page,claims){
  for(const c of claims){
    const box=card();box.append(el('h2','','Đơn UG'+c.order_id),el('p','',c.reason),el('p','','Số tiền yêu cầu '+currency(c.requested)),el('strong','',c.status==='PENDING'?'Chờ quản trị viên duyệt':labels[c.status]));
    if(role()==='customer')box.append(link('Xem chi tiết','#don-hang?tab=claims&claim='+c.complaint_id));
    if(role()==='admin')box.append(link('Trao đổi liên quan hồ sơ','#quan-ly/hoi-thoai?claim='+c.complaint_id));
    if(role()==='admin')box.append(link(c.status==='PENDING'?'Xét yêu cầu hoàn tiền':'Xem kết quả',
      '#quan-ly/khieu-nai?claim='+c.complaint_id,primary));
    page.append(box);
  }if(!claims.length)page.append(el('p','','Chưa có khiếu nại.'));
}
async function walletPage(page){
  const wallet=await api('shop/wallet');
  page.classList.add('buyer-wallet');
  page.append(title('Ví UniGear'),el('p','store-catalog-note','Số dư dùng để thanh toán đơn hàng UniGear.'));
  const now=new Date();
  const monthPaid=wallet.entries.reduce((total,entry)=>{
    const when=new Date(entry.created_at);
    return entry.type==='PAYMENT'&&when.getFullYear()===now.getFullYear()&&when.getMonth()===now.getMonth()
      ? total-Number(entry.amount) : total;
  },0);
  const balances=el('div','live-columns wallet-balances');
  for(const [label,amount] of [['Số dư khả dụng',wallet.balance],['Đã thanh toán tháng này',monthPaid]]){
    const summary=card();
    summary.append(el('p','',label),el('strong','design-wallet-amount',currency(amount)));
    balances.append(summary);
  }
  if(wallet.pending!=null){
    const pending=card();
    pending.append(el('p','','Đang chờ'),el('strong','design-wallet-amount',currency(wallet.pending)));
    balances.insertBefore(pending,balances.lastElementChild);
  }
  page.append(balances,el('h2','','Lịch sử giao dịch'));
  let balanceAfter=Number(wallet.balance);
  const entries=wallet.entries.map(entry=>{
    const item={...entry,balanceAfter};
    balanceAfter-=Number(entry.amount);
    return item;
  });
  if(entries.length){
    page.append(managementTable(entries,[
      ['Giao dịch',entry=>entry.order_id?link('Đơn UG'+entry.order_id,'#order/'+entry.order_id):date(entry.created_at)],
      ['Loại',entry=>labels[entry.type]||entry.type],
      ['Số tiền',entry=>(Number(entry.amount)>0?'+':'')+currency(entry.amount)],
      ['Số dư sau',entry=>currency(entry.balanceAfter)]
    ],[],null,false));
  }else page.append(el('p','','Chưa có giao dịch.'));
  page.append(link('Tiếp tục mua sắm','#catalog','design-action primary wallet-continue'));
}
async function addressesPage(page,selectedId) {
  const list=await api('shop/addresses');
  const selected=list.find(address=>String(address.address_id)===selectedId);
  page.append(title('Sổ địa chỉ nhận hàng'),
    el('p','store-catalog-note','Địa chỉ đã dùng được lưu trong từng đơn hàng.'));
  if(list.length){
    page.append(managementTable(list,[
      ['Người nhận',()=>[account.name,account.phone].filter(Boolean).join(' · ')],
      ['Địa chỉ',address=>[address.detail,address.ward,address.district,address.province].join(', ')],
      ['Nhãn',address=>address.is_default?'Mặc định':'—'],
      ['Thao tác',address=>link('Chọn','#dia-chi?id='+address.address_id)]
    ],[],null,false));
  }else page.append(el('p','','Chưa có địa chỉ nhận hàng.'));
  const recipient=field('recipient','Người nhận','text',selected?.recipient_name||account.name);
  const phone=field('recipientPhone','Điện thoại','tel',selected?.phone||account.phone||'');
  const label=field('label','Nhãn','text',selected?.label||'');
  for(const item of [recipient,phone,label]){
    const input=item.querySelector('input');
    input.readOnly=true;input.required=false;
  }
  const fields=[recipient,phone,field('province','Tỉnh / thành phố','text',selected?.province||''),
    field('district','Quận / Huyện','text',selected?.district||''),
    field('ward','Phường / Xã','text',selected?.ward||''),
    field('detail','Địa chỉ chi tiết','text',selected?.detail||'')];
  const form=submitForm(fields,'Lưu địa chỉ',async data=>{
    const {province,district,ward,detail}=data;
    await api(selected?'shop/addresses/'+selected.address_id:'shop/addresses',selected?'PUT':'POST',{province,district,ward,detail});
    if(selected) redirect('#dia-chi');
    else await render();
  });
  const formGrid=el('div','registration-grid');
  const defaultStatus=field('defaultStatus','Đặt mặc định','text',selected?.is_default?'Có':'Không');
  defaultStatus.querySelector('input').readOnly=true;
  formGrid.append(...fields,defaultStatus,label);form.prepend(formGrid);
  const editor=card();
  editor.append(el('h2','','Thêm / sửa địa chỉ'),form);
  if(selected){
    const actions=el('div','store-actions address-actions');
    if(!selected.is_default) actions.append(button('Đặt làm mặc định',async()=>{
      await api('shop/addresses/'+selected.address_id+'/default','PUT',{});
      await render();
    }));
    actions.append(button('Xóa địa chỉ',()=>confirmRemoval(page,{
      title:selected.label?'Xóa địa chỉ '+selected.label+'?':'Xóa địa chỉ này?',
      detail:[selected.recipient_name||account.name,[selected.detail,selected.ward,selected.district,selected.province].filter(Boolean).join(', ')].filter(Boolean).join(' • '),
      warning:'Địa chỉ sẽ được xóa khỏi sổ nhận hàng. Các đơn đã đặt vẫn giữ địa chỉ đã lưu.',
      confirmLabel:'Xóa địa chỉ',
      cancelLabel:'Giữ địa chỉ',
      remove:async()=>{
        await api('shop/addresses/'+selected.address_id,'DELETE');
        const remaining=list.filter(address=>address.address_id!==selected.address_id);
        const notice=el('p','receipt-notice removal-receipt',
          (selected.label?'Địa chỉ '+selected.label:'Địa chỉ đã chọn')+' đã được xóa. Các đơn đã đặt vẫn giữ địa chỉ đã lưu.');
        notice.setAttribute('role','status');
        page.replaceChildren(title('Đã xóa địa chỉ'),notice);
        if(remaining.length)page.append(managementTable(remaining,[
          ['Người nhận',address=>[address.recipient_name||account.name,address.phone||account.phone].filter(Boolean).join(' • ')],
          ['Địa chỉ còn lại',address=>[address.detail,address.ward,address.district,address.province].filter(Boolean).join(', ')],
          ['Nhãn',address=>address.label||'—']
        ],[],null,false));
        else page.append(el('p','','Chưa có địa chỉ nhận hàng.'));
        page.append(sellerActions(link('Quản lý địa chỉ','#dia-chi',primary),link('Về hồ sơ','#tai-khoan')));
        document.title='Đã xóa địa chỉ | UniGear';
        page.querySelector('h1').tabIndex=-1;
        page.querySelector('h1').focus();
      }
    })),link('Thêm địa chỉ khác','#dia-chi'));
    editor.append(actions);
  }
  page.append(editor,link('Về hồ sơ','#tai-khoan'));
}
async function inbox(page,id,recipient,shopName) {
  const rooms=await api('shop/rooms'), seller=role()==='seller';
  const active=id?rooms.find(room=>String(room.chat_room_id)===id):shopName?rooms.find(room=>room.name===shopName):recipient?rooms.find(room=>room.email===recipient||room.full_name===recipient):rooms[0];
  const roomName=room=>seller?room.full_name:room.name;
  const avatar=room=>{
    const name=roomName(room);
    const initials=(name.match(/(?:^|\s)\p{L}|(?<=\p{Ll})\p{Lu}/gu)||[]).slice(0,2).join('').replace(/\s/g,'').toUpperCase();
    const icon=el('span','inbox-avatar',initials||name.slice(0,2).toUpperCase());
    icon.dataset.accent=Number(room.chat_room_id)%2?'warm':'cool';
    icon.setAttribute('aria-hidden','true');
    return icon;
  };
  page.classList.add('inbox-page');
  const cols=el('div','inbox-layout'),sidebar=el('aside','inbox-sidebar'),list=el('nav','inbox-rooms');
  const conversation=el('section','conversation');
  const search=el('input','inbox-search');
  search.type='search';
  search.value=recipient||'';
  search.placeholder='Tìm cuộc trò chuyện';
  search.setAttribute('aria-label',search.placeholder);
  sidebar.append(el('h2','','Cuộc trò chuyện'),search,list);
  cols.append(sidebar,conversation);
  page.append(title('Tin nhắn'),el('p','store-catalog-note',seller?'Trao đổi và hỗ trợ khách hàng của shop.':'Trao đổi với các cửa hàng bạn quan tâm.'),cols);
  function drawRooms(){
    const term=search.value.trim().toLocaleLowerCase('vi');
    list.replaceChildren();
    for(const room of rooms.filter(room=>roomName(room).toLocaleLowerCase('vi').includes(term))){
      const item=link(roomName(room),'#tin-nhan/'+room.chat_room_id,'inbox-room');
      const summary=el('span','inbox-room-summary');
      summary.append(el('strong','',roomName(room)));
      if(room.last_content)summary.append(el('small','inbox-preview',room.last_content));
      item.replaceChildren(avatar(room),summary);
      if(room.last_sent_at)item.append(el('time','inbox-time',messageTime(room.last_sent_at)));
      if(room===active)item.setAttribute('aria-current','page');
      list.append(item);
    }
    if(!list.childElementCount)list.append(el('p','','Không có cuộc trò chuyện phù hợp.'));
  }
  search.addEventListener('input',drawRooms);
  drawRooms();
  if(!active){
    conversation.append(el('p','inbox-empty',(id||shopName)?'Không tìm thấy cuộc trò chuyện.':recipient?'Chọn cuộc trò chuyện với khách trong danh sách.':'Chưa có cuộc trò chuyện.'));
    return;
  }
  const chatHeader=el('div','inbox-heading');
  const identity=el('div','inbox-identity');
  identity.append(avatar(active),el('h2','',roomName(active)));
  chatHeader.append(identity,
    link(seller?'Đơn hàng của shop':'Đơn hàng của tôi',seller?'#quan-ly/don-hang':'#don-hang','design-action'));
  const history=el('div','inbox-messages');
  history.setAttribute('aria-label','Lịch sử tin nhắn');
  const messages=await api('shop/rooms/'+active.chat_room_id);
  let previousDay;
  for(const msg of messages){
    const day=new Date(msg.sent_at).toLocaleDateString('vi-VN');
    if(day!==previousDay){history.append(el('p','inbox-day',day));previousDay=day;}
    const own=msg.sender_side===(seller?'STORE':'CUSTOMER');
    const message=el('div',own?'inbox-message own':'inbox-message');
    message.append(el('p','',msg.content),el('small','',messageTime(msg.sent_at)+(own?' · Đã gửi':'')));
    history.append(message);
  }
  if(!messages.length)history.append(el('p','inbox-empty','Chưa có tin nhắn.'));
  const content=field('content','Tin nhắn');
  const input=content.querySelector('input');
  content.classList.add('inbox-content-field');
  content.firstChild.remove();
  input.setAttribute('aria-label','Tin nhắn');
  input.maxLength=2000;
  input.placeholder='Nhập tin nhắn…';
  const form=submitForm([content],'Gửi',async data=>{
    const message=data.content.trim();
    if(!message)return;
    await api('shop/rooms/'+active.chat_room_id,'POST',{content:message});
    await render();
    tell('Đã gửi tin nhắn.');
  });
  form.classList.add('inbox-composer');
  const send=form.querySelector('button[type=submit]');
  send.disabled=true;
  input.addEventListener('input',()=>{send.disabled=!input.value.trim();});
  const hint=el('small','inbox-composer-hint','Chỉ tin nhắn chữ • Tối đa 2.000 ký tự');
  input.setAttribute('aria-describedby','inbox-composer-hint');
  hint.id='inbox-composer-hint';
  form.append(hint);
  conversation.append(chatHeader,history,form);
  requestAnimationFrame(()=>{history.scrollTop=history.scrollHeight;});
}
async function workspace(page,section,query) {
  if(role()==='customer'){redirect('#tai-khoan');return;}
  const admin=role()==='admin',data=await api('shop/workspace'),side=el('aside','workspace-sidebar'),main=el('div','workspace-content'),nav=el('nav');
  const shop=data.shops[0];
  if(!admin&&!shop?.restriction&&['PENDING','SUSPENDED'].includes(shop?.status)){
    redirect('#ho-so-mo-shop');
    return;
  }
  page.className='workspace management-workspace'+(admin?' admin-workspace':' seller-workspace');side.append(link('UniGear','#san-pham','auth-brand'),el('small','',admin?'ADMIN CONSOLE':'SELLER CENTER'),nav);page.append(side,main);
  nav.id='workspace-navigation';
  const menu=button('Menu',()=>{
    menu.setAttribute('aria-expanded',String(side.classList.toggle('workspace-menu-open')));
  });
  menu.classList.add('workspace-menu-toggle');
  menu.setAttribute('aria-expanded','false');
  menu.setAttribute('aria-controls',nav.id);
  nav.before(menu);
  const items=[['','Tổng quan'],['san-pham','Sản phẩm'],['don-hang','Đơn hàng'],['vi','Ví và giao dịch']];
  if(admin)items.splice(1,items.length,
    ['tai-khoan','Tài khoản'],['cua-hang','Cửa hàng'],['san-pham','Sản phẩm'],['don-hang','Đơn hàng'],
    ['khieu-nai','Khiếu nại'],['vi','Ví demo'],['danh-muc','Danh mục'],['nhat-ky','Audit log']);else items.push(['tin-nhan','Tin nhắn'],['ho-so','Hồ sơ shop']);
  if(!admin)items[3][1]='Ví & giao dịch';
  const activeSection=section==='tao-tai-khoan'&&query.get('role')==='seller'?'cua-hang':({'sua-san-pham':'san-pham','luu-tru':'san-pham','diem-sao':'san-pham','hoi-thoai':'khieu-nai','tao-tai-khoan':'tai-khoan','email':'cua-hang','chi-tiet-cua-hang':'cua-hang','chi-tiet-tai-khoan':'tai-khoan'})[section]||section||'';
  for(const [slug,name] of items){const a=link(name,slug==='tin-nhan'?'#tin-nhan':'#quan-ly'+(slug?'/'+slug:''));if(activeSection===slug)a.setAttribute('aria-current','page');nav.append(a);}
  nav.append(button('Đăng xuất',async()=>{await api('sessions','DELETE');account=null;walletReceipt=null;nextAfterLogin=null;redirect('#bat-dau');}));
  const topbar=el('header');
  topbar.append(el('b','',admin?'Quản trị UniGear':shop?shop.name+' / '+(shop.status==='ACTIVE'&&!shop.restriction?'Shop đang hoạt động':shopStatus(shop)):'Cửa hàng'));
  const profileActions=el('div','workspace-profile-actions');
  profileActions.append(el('span','seller-role-badge',(admin?'ADMIN':'SELLER')+' • Vai trò cố định'),
    link('Hồ sơ',sellerProfile));
  topbar.append(profileActions);main.append(topbar);
  if(admin&&section!=='cua-hang'&&section!=='chi-tiet-cua-hang'){
    await adminWorkspace(main,data,section,query);
    return;
  }
  if(!admin&&section==='ho-so-ca-nhan'){await sellerProfilePage(main,query);return;}
  if(!admin&&section==='ho-so'&&shop){await sellerProfilePage(main,query,shop);return;}
  if(!admin&&section==='san-pham'){await sellerProductsPage(main,data,query);return;}
  if(!admin&&section==='don-hang'){await sellerOrderPage(main,query);return;}
  if(!admin&&section==='vi'){await sellerWalletPage(main);return;}

  if(section==='sua-san-pham'){await sellerProductDetail(main,data,query.get('product'),query);return;}
  if(section==='tin-nhan'){await inbox(main,query.get('room'),query.get('recipient'));return;}
  if(section==='luu-tru'){await archivedProducts(main);return;}
  if(section==='diem-sao'){await sellerRatings(main,query.get('product'),query.get('variant'));return;}
  if(admin&&section==='cua-hang'){
    const pending=query.get('status')==='pending';
    const queue=data.shops.filter(shop=>shop.status==='PENDING');
    const owners=new Map(data.accounts.map(owner=>[String(owner.user_id),owner]));
    const stores=(pending?queue:data.shops).map(shop=>{
      const owner=owners.get(String(shop.owner_id));
      return {...shop,code:'SHOP-'+String(shop.store_id).padStart(4,'0'),
        owner:owner?.full_name||'',email:owner?.email||'',displayStatus:shop.restriction?'Đã duyệt':shopStatus(shop),activity:shop.restriction?shopStatus(shop):shop.status==='ACTIVE'?'Đang bán':'Chưa mở bán'};
    });
    sellerHeading(main,pending?'Hồ sơ mở shop chờ duyệt':'Quản lý cửa hàng','Quản lý hồ sơ, xét duyệt và trạng thái cửa hàng');
    main.append(
      sellerActions(link(pending?'Tất cả cửa hàng':'Hồ sơ chờ duyệt ('+queue.length+')',
        '#quan-ly/cua-hang'+(pending?'':'?status=pending'),pending?'design-action':primary)),
      managementTable(stores,[
        ['Cửa hàng',shop=>shop.name],['Chủ shop',shop=>shop.owner||'—'],
        ['Duyệt',shop=>shop.displayStatus],['Hoạt động',shop=>shop.activity],['Tỉnh/thành',shop=>shop.province||'—'],['Ngành hàng',shop=>shop.category||'—'],
        ['Thao tác',shop=>link('Xem hồ sơ',
          '#quan-ly/chi-tiet-cua-hang?id='+shop.store_id+(pending?'&from=pending':''),'design-action seller-table-action')]
      ],pending?[]:[['displayStatus','Trạng thái duyệt'],['activity','Hoạt động'],['province','Tỉnh/thành'],['category','Ngành hàng']],pending?null:'unigear-admin-shops:'+account.id,
      true,{
        placeholder:'Tên shop, chủ shop, email hoặc mã hồ sơ',
        action:link('Tạo Seller / cửa hàng','#quan-ly/tao-tai-khoan?role=seller',primary),
        sorts:[['name','Tên cửa hàng • A → Z'],['name-desc','Tên cửa hàng • Z → A']],
        secondarySorts:[['new','Mã hồ sơ • Giảm dần'],['old','Mã hồ sơ • Tăng dần']],
        sort:(a,b,key,secondary)=>{
          const nameOrder=a.name.localeCompare(b.name,'vi');
          return (key==='name-desc'?-nameOrder:nameOrder)||
            (secondary==='old'?a.store_id-b.store_id:b.store_id-a.store_id);
        }
      }));
    return;
  }
  if(admin&&section==='chi-tiet-cua-hang'){
    await adminShopDetail(main,data,query);
    return;
  }
  const lines=await api('shop/orders'),orders=new Map(),days=new Map(),best=new Map();
  for(const l of lines){
    const o=orders.get(l.order_id)||{...l,total:Number(l.shipping_fee)-Number(l.discount)};o.total+=lineTotal(l);orders.set(l.order_id,o);
    if(l.status==='DELIVERED')best.set(l.name,(best.get(l.name)||0)+l.quantity);
  }
  let paid=0,pending=0,held=0;
  for(const o of orders.values()){paid+=o.total;if(!['CANCELLED','DELIVERED'].includes(o.status))held+=o.total;if(o.status==='PENDING')pending++;
    const day=new Date(o.created_at).toLocaleDateString('vi-VN');days.set(day,(days.get(day)||0)+o.total);}
  sellerHeading(main,'Tổng quan shop',[shop?.name,'Hôm nay, '+new Date().toLocaleDateString('vi-VN'),'Tiền DEMO_VND'].filter(Boolean).join(' • '));
  const metrics=el('div','workspace-metrics');main.append(metrics);
  const wallet=await api('shop/wallet');
  const kpis=[['Đơn mới',pending],['Thanh toán từ khách',currency(paid)],['Ví đang chờ',currency(held)],['Ví khả dụng',currency(wallet.balance)]];
  const metricNotes=['Cần xác nhận','Giá trị đã thu qua ví','Chờ xác nhận nhận hàng','Tiền demo đã mở'];
  for(const [index,[k,v]] of kpis.entries()){
    const c=card();c.append(el('small','',k),el('strong','',String(v)));
    if(index===1||index===3)c.classList.add('desktop-workspace-metric');
    c.append(el('small','seller-metric-note',metricNotes[index]));
    metrics.append(c);
  }
  if(shop&&shop.status!=='ACTIVE'){
    main.append(el('p','rating-notice','Trạng thái cửa hàng: '+shopStatus(shop)));
  }
  const tasks=card(), pendingProducts=data.products.filter(p=>p.status==='PENDING').length;
  tasks.append(el('h2','','Cần xử lý'));
  tasks.append(el('p','store-catalog-note',pendingProducts+' sản phẩm chờ duyệt • '+pending+' đơn chờ xác nhận'),
    link('Xử lý đơn mới',sellerOrders+'?tab=pending',primary));
  tasks.classList.add('desktop-workspace-queue');
  main.append(tasks);
  const top=card(), list=el('ol','seller-best-products');
  top.classList.add('seller-overview-top','desktop-workspace-queue');
  top.append(el('h2','','Top 3 sản phẩm bán chạy của shop'),el('p','store-catalog-note','Xếp theo số lượng đã giao'));
  for(const [name,qty] of [...best].sort((a,b)=>b[1]-a[1]).slice(0,3)){
    const item=el('li');
    item.append(el('span','',name),el('span','',qty+' sản phẩm'));
    list.append(item);
  }
  top.append(best.size?list:el('p','','Chưa có sản phẩm đã giao.'));
  main.append(top);
  const activity=salesActivity(days,currency,undefined,true);
  activity.classList.add('desktop-workspace-queue');
  main.append(activity,tabletWorkQueue([...orders.values()].filter(order=>['PENDING','CONFIRMED'].includes(order.status)).map(order=>({
    name:'UG'+order.order_id+' • '+(order.recipient_name||'—'),
    status:order.status,url:sellerOrderUrl(order.order_id)
  }))));
}
async function render() {
  const version=++renderVersion, hash=location.hash.slice(1)||'bat-dau';
  const [path,search]=hash.split('?'),query=new URLSearchParams(search);
  const productAlias=/^san-pham-(\d+)$/.exec(path);
  const [screen,id]=productAlias?['p',productAlias[1]]:path.split('/');
  const entry=['bat-dau','khong-gian'].includes(screen), auth=['dang-nhap','dang-ky','thiet-lap'].includes(screen);
  const isRecovery=['khoi-phuc','dat-lai-mat-khau','tai-khoan-vo-hieu'].includes(screen);
  const header=document.querySelector('.design-header');
  header.hidden=entry||auth||isRecovery||screen==='quan-ly'||screen==='ho-so-mo-shop'||screen==='sua-san-pham'||(screen==='tin-nhan'&&role()==='seller');byId('bat-dau').hidden=screen!=='bat-dau';byId('khong-gian').hidden=screen!=='khong-gian';
  const host=byId('screen');host.hidden=entry;document.title='UniGear';
  document.querySelector('.live-mobile-nav').hidden=header.hidden;
  if(entry){
    if(screen==='khong-gian')showStoreGuide(query.get('view')||'roles');
    host.replaceChildren();
    window.scrollTo(0,0);
    return;
  }
  const page=el('section','live-page');
  try {
    if(screen==='khoi-phuc'||screen==='dat-lai-mat-khau')recovery(page,screen==='dat-lai-mat-khau',query.get('code'),query.get('role'));
    else if(screen==='tai-khoan-vo-hieu'){
      page.classList.add('disabled-account-page');
      const loginRole=['seller','admin'].includes(id)?id:'customer';
      page.append(title('Tài khoản đang bị vô hiệu hóa'),
        el('p','store-catalog-note','UniGear'),
        el('p','payment-case-notice','Bạn chưa thể sử dụng tài khoản này. Hãy liên hệ quản trị viên để được hỗ trợ.'),
        link('Về đăng nhập','#dang-nhap/'+loginRole,primary));
    }
    else if(auth)await login(page,id||'customer',screen==='dang-nhap'?'login':screen==='thiet-lap'?'setup':'signup');
    else if(['san-pham','catalog','shop'].includes(screen))await catalog(page,query,screen==='shop'?Number(id):null);
    else if(screen==='p')await product(page,id,query);
    else if(screen==='chinh-sach')shoppingPolicy(page);
    else if(screen==='thanh-toan'&&query.get('case')==='balance')
      paymentIssue(page,'balance','Khi số dư ví thấp hơn tổng đơn, hãy giảm số lượng hoặc xem lại số dư.');
    else if(screen==='thanh-toan'&&query.get('case')==='stock')
      paymentIssue(page,'stock','Nếu một người mua khác đã mua món cuối, hãy cập nhật giỏ hoặc chọn phân loại khác.');
    else if(screen==='kiem-tra-thanh-toan')await checkoutStatus(page);
    else if(!account&&screen==='quan-ly'){
      const requestedRole=query.get('role');
      if(['seller','admin'].includes(requestedRole))redirectToLogin(requestedRole);
      else{nextAfterLogin=null;redirect('#khong-gian');}
      return;
    }
    else if(!account&&screen==='ho-so-mo-shop'&&['pending','revision'].includes(query.get('status'))){
      page.className='live-registration auth-paper';
      const panel=el('section','registration-panel');
      panel.append(title(query.get('status')==='pending'?'Hồ sơ đang chờ duyệt':'Hồ sơ cần bổ sung'),
        el('p','auth-role-notice','Đăng nhập bằng tài khoản Seller để xem hồ sơ và trạng thái xử lý.'),
        button('Đăng nhập Seller',()=>redirectToLogin('seller'),primary),
        link('Quay lại','#dang-nhap/seller'));
      page.append(panel);
    }
    else if(!account){redirectToLogin(screen==='ho-so-mo-shop'?'seller':'customer');return;}
    else if(screen==='gio-hang'||screen==='thanh-toan')await cartPage(page,screen==='thanh-toan');
    else if(screen==='ho-so-mo-shop')await sellerApplicationPage(page);
    else if(screen==='dat-hang'){
      const records=await api('shop/orders');
      const orders=new Map();
      for(const line of records){
        const key=String(line.order_id);
        const entry=orders.get(key)||{...line,paid:Number(line.shipping_fee)-Number(line.discount)};
        entry.paid+=lineTotal(line);
        orders.set(key,entry);
      }
      const ids=id?.split(',')||[];
      if(!ids.length||new Set(ids).size!==ids.length||ids.some(key=>!orders.has(key))){redirect('#don-hang');return;}
      const paidTotal=ids.reduce((total,id)=>total+orders.get(id).paid,0);
      page.append(title('Đặt hàng thành công!'),
        el('p','store-catalog-note','Đã thanh toán '+currency(paidTotal)+' qua Ví UniGear'),
        el('p','receipt-notice','Đã tạo '+ids.length+' đơn theo shop. Bạn có thể xem lại trang này mà không thanh toán lại.'),
        managementTable(ids.map(key=>orders.get(key)),[
          ['Mã đơn / shop',order=>'UG'+order.order_id+' · '+order.shop],
          ['Tiền đã trả',order=>currency(order.paid)],
          ['Trạng thái',order=>labels[order.status]||order.status],
          ['Thao tác',order=>link('Xem đơn','#order/'+order.order_id)]
        ],[],null,false));
      const summary=card();
      summary.append(el('h2','','Đã ghi nhận trong cùng một lần mua'),
        el('p','','Tổng đã trả '+currency(ids.reduce((total,key)=>total+orders.get(key).paid,0))));
      const actions=el('div','store-actions');
      actions.append(link('Theo dõi đơn hàng','#don-hang',primary),link('Lịch sử ví','#vi'),link('Về trang chủ','#san-pham'));
      page.append(summary,actions);
    }else if(screen==='order'&&role()==='admin'){redirect(sellerOrders+'?order='+encodeURIComponent(id));return;}
    else if(screen==='order'&&role()==='seller'){redirect(sellerOrderUrl(id));return;}
    else if(screen==='don-hang'&&role()==='seller'){redirect(sellerOrders+(query.size?'?'+query:''));return;}
    else if(screen==='don-hang'||screen==='order')await ordersPage(page,query.get('tab')||'all',screen==='order'?id:null,query.get('review')||query.get('rate'),query.get('view'),query.get('claim'),null,query.get('stars'));
    else if(screen==='muc-da-luu')await savedPage(page);
    else if(screen==='vi')await walletPage(page);
    else if(screen==='quan-ly')await workspace(page,id,query);
    else if(screen==='tin-nhan'){
      if(role()==='seller')await workspace(page,'tin-nhan',new URLSearchParams({room:id||'',recipient:query.get('buyer')||''}));
      else await inbox(page,id,null,query.get('shop'));
    }
    else if(screen==='dia-chi')await addressesPage(page,query.get('id'));
    else if(screen==='tai-khoan'&&(role()==='seller'||role()==='admin')){redirect(sellerProfile+(query.size?'?'+query:''));return;}
    else if(screen==='ho-so-da-luu'){
      if(!requireBuyer())return;
      if(window.history.state?.savedProfile!==account.id){redirect('#tai-khoan');return;}
      page.append(title('Đã lưu hồ sơ'),el('p','store-catalog-note','Hồ sơ UniGear'),
        el('p','receipt-notice','Thông tin hồ sơ đã được lưu.'),link('Về hồ sơ','#tai-khoan',primary));
    }
    else if(screen==='tai-khoan')await accountSettings(page,query.get('view'));
    else if(screen==='sua-san-pham')await workspace(page,'sua-san-pham',new URLSearchParams({product:id,variant:query.get('variant')||''}));
    else{redirect('#bat-dau');return;}
  }catch(e){
    if(version!==renderVersion)return;
    if(e.status===401&&account){const key=role();account=null;redirectToLogin(key);return;}
    page.replaceChildren(title('Chưa thể mở trang'),el('p','',e.message),button('Thử lại',render),link('Về cửa hàng','#san-pham'));
  }
  if(version!==renderVersion)return;
  host.replaceChildren(page);document.title=(page.querySelector('h1,h2')?.textContent||'Cửa hàng')+' | UniGear';
  const activeNav={
    catalog:'#san-pham',p:'#san-pham',shop:'#san-pham','chinh-sach':'#san-pham',
    'thanh-toan':'#gio-hang','dat-hang':'#san-pham','kiem-tra-thanh-toan':'#gio-hang',
    order:'#don-hang','dia-chi':'#tai-khoan'
  }[screen]||'#'+screen;
  for(const a of header.querySelectorAll('nav a')){
    if(a.hash===activeNav)a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  window.scrollTo(0,0);
}
byId('search').onsubmit=e=>{e.preventDefault();location.hash='catalog?q='+encodeURIComponent(byId('keyword').value.trim());};
buildStoreEntrance(()=>account?{role:role()}:null, '#ho-so-mo-shop');
(async()=>{
  try{account=await api('sessions');}catch(e){if(e.status!==401)tell(e.message);}
  window.addEventListener('hashchange',render);await render();
})();
