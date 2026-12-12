function sellerProductUrl(id, params={}) {
  return sellerProducts+'?'+new URLSearchParams({product:id,...params});
}

async function sellerProductsPage(page,data,query) {
  const id=query.get('product');
  if(id){
    await sellerProductDetail(page,data,id,query);
    return;
  }
  if(query.has('submitted')){
    const created=query.get('submitted');
    const controls=[link('Danh sách sản phẩm',sellerProducts,primary)];
    if(data.products.some(p=>String(p.product_id)===created)){
      controls.push(link('Sửa hồ sơ sản phẩm',sellerProductUrl(created,{detail:1})));
    }
    sellerResult(page,'Đã gửi sản phẩm duyệt','PENDING_REVIEW • Quản trị viên sẽ kiểm tra trước khi sản phẩm được công khai.',...controls);
    return;
  }
  if((query.get('new')==='1'||query.get('create')==='1')&&data.shops.some(s=>s.status==='ACTIVE')){
    sellerHeading(page,'Thêm sản phẩm',data.shops.find(shop=>shop.status==='ACTIVE')?.name||'Cửa hàng');
    const general=card(), first=card(), categories=await api('categories');
    const draftKey='unigear-product-draft:'+account.id;
    let draft={};
    try{draft=JSON.parse(localStorage.getItem(draftKey)||'{}')||{};}catch{}
    const name=field('name','Tên sản phẩm','text',draft.name||'');
    name.querySelector('input').placeholder='Tên sản phẩm mới';
    const category=selectField('categoryId','Danh mục',[['','Chọn danh mục'],...categories.map(c=>[c.categoryId,c.categoryName])]);
    category.querySelector('select').value=draft.categoryId||'';
    const description=field('description','Mô tả','text',draft.description||'');
    description.querySelector('input').required=false;
    description.querySelector('input').placeholder='Mô tả sản phẩm';
    const fields=[field('color','Màu','text',draft.color||''),field('connector','Đầu kết nối','text',draft.connector||''),
      field('price','Giá bán (đ)','number',draft.price||''),field('stock','Tồn kho','number',draft.stock??''),
      readOnlyField('status','Trạng thái','Nháp')];
    const file=el('input');
    file.type='file';
    file.accept='image/png,image/jpeg';
    file.hidden=true;
    const fileStatus=el('p','store-catalog-note');
    fileStatus.setAttribute('role','status');
    file.addEventListener('change',()=>{
      const chosen=file.files[0];
      if(!chosen)return;
      if(!['image/png','image/jpeg'].includes(chosen.type)||chosen.size>5000000){
        file.value='';
        fileStatus.textContent='Chọn ảnh PNG hoặc JPEG tối đa 5 MB.';
        return;
      }
      fileStatus.textContent=chosen.name;
    });
    const form=submitForm([],'Gửi Admin duyệt',async input=>{
      const {color,connector,name,categoryId,description,price,stock}=input;
      if(!color.trim()||!connector.trim())throw Error('Vui lòng nhập màu và đầu kết nối.');
      const listing={name,categoryId,description,price,stock,variant:color.trim()+' / '+connector.trim()};
      let payload=listing;
      if(file.files[0]){
        payload=new FormData();
        payload.append('listing',new Blob([JSON.stringify(listing)],{type:'application/json'}));
        payload.append('file',file.files[0]);
      }
      const result=await api('shop/products','POST',payload);
      try{localStorage.removeItem(draftKey);}catch{}
      let createdId=result?.id;
      if(!createdId){
        const existing=new Set(data.products.map(p=>String(p.product_id)));
        const updated=await api('shop/workspace').catch(()=>null);
        const candidates=updated?.products.filter(p=>!existing.has(String(p.product_id))&&p.name===input.name.trim())||[];
        if(candidates.length===1)createdId=candidates[0].product_id;
      }
      location.hash=sellerProducts+'?submitted='+encodeURIComponent(createdId||'1-sent');
    });
    const generalGrid=el('div','registration-grid'), firstGrid=el('div','registration-grid');
    generalGrid.append(name,category,description);
    firstGrid.append(...fields);
    general.append(el('h2','','Thông tin chung'),generalGrid);
    const choosePhoto=el('button','design-action','Tải ảnh sản phẩm / loại');
    choosePhoto.type='button';
    choosePhoto.onclick=()=>file.click();
    first.append(el('h2','','Loại đầu tiên'),firstGrid,file,sellerActions(choosePhoto),fileStatus);
    const submit=form.querySelector('button[type=submit]');
    const status=el('p','receipt-notice');
    status.hidden=true;
    status.setAttribute('role','status');
    const save=button('Lưu nháp',()=>{
      const values=Object.fromEntries(new FormData(form));
      delete values.status;
      localStorage.setItem(draftKey,JSON.stringify(values));
      status.textContent='Đã lưu nháp trên trình duyệt này.';
      status.hidden=false;
    });
    form.prepend(general,first);
    form.append(sellerActions(save,submit,link('Hủy',sellerProducts)),status);
    page.append(form);
    return;
  }
  sellerHeading(page,'Quản lý sản phẩm','UniGear • DEMO_VND');
  const metrics=data.products.some(p=>p.status==='APPROVED')
    ? await api('shop/metrics').catch(()=>[]) : [];
  const ratings=new Map(metrics.map(entry=>[String(entry.product_id),entry]));
  const products=data.products.map(p=>({...p,
    visibility:p.status==='HIDDEN'?'Đã ẩn':p.status==='APPROVED'?'Đang bán':'Chưa công khai',
    deletion:p.status==='HIDDEN'?'Đã xóa':'Chưa xóa'
  }));
  const list=managementTable(products,[
    ['Sản phẩm',p=>p.name],['Danh mục',p=>p.category_name],
    ['Trạng thái',p=>labels[p.status]||p.status],['Số loại',p=>p.variant_count],
    ['Thao tác',p=>p.status==='HIDDEN'?link('Xem dữ liệu đã xóa','#quan-ly/luu-tru'):link('Sửa',sellerProductUrl(p.product_id,{detail:1}))],
    ['Điểm sao',p=>{
      const entry=ratings.get(String(p.product_id));
      if(p.status==='HIDDEN')return '—';
      if(!(entry?.ratings>0))return '—';
      const label='★ '+Number(entry.stars).toLocaleString('vi-VN',{minimumFractionDigits:1,maximumFractionDigits:1});
      return link(label,'#quan-ly/diem-sao?product='+p.product_id,'design-action');
    }]
  ],[['category_name','Danh mục'],['status','Trạng thái duyệt'],['visibility','Hiển thị'],['deletion','Đã xóa mềm']],null,true,{
    placeholder:'Tên, danh mục, mã sản phẩm',
    ...(products.some(p=>p.created_at)?{dateKey:'created_at',datePosition:3,dateLabels:['Ngày tạo từ','Ngày tạo đến']}:{}),
    sorts:[['recent','Mã sản phẩm giảm'],['name','Tên tăng dần']],
    sort:(a,b,key)=>key==='name'?a.name.localeCompare(b.name,'vi'):b.product_id-a.product_id
  });
  list.classList.add('seller-product-list');
  if(data.shops.some(shop=>shop.restriction==='close')){
    const notice=el('p','rating-notice seller-shop-warning','Cửa hàng đang đóng. Liên hệ Admin để mở lại và tiếp tục đăng bán.');
    page.append(notice);
  }
  page.append(list);
  const actions=sellerActions();
  if(data.shops.some(s=>s.status==='ACTIVE'))actions.append(link('Thêm sản phẩm',sellerProducts+'?new=1',primary));
  actions.append(link('Xem sản phẩm đã xóa','#quan-ly/luu-tru'));
  page.append(actions);
}

async function sellerProductDetail(page,data,id,query) {
  const path='shop/management/products/'+encodeURIComponent(id);
  const detail=await api(path),product=detail.product;
  const available=detail.variants.filter(v=>!v.deleted_at);
  const selected=available.find(v=>[String(v.variant_id),v.name.replaceAll(' / ',' • ')].includes(query.get('variant')))||available[0];
  const detailUrl=sellerProductUrl(id,{detail:1,...(selected?{variant:selected.variant_id}:{})});
  if(query.has('submitted')){
    sellerResult(page,'Đã gửi sản phẩm duyệt','PENDING_REVIEW • Quản trị viên sẽ kiểm tra trước khi sản phẩm được công khai.',
      link('Danh sách sản phẩm',sellerProducts,primary),link('Sửa hồ sơ sản phẩm',detailUrl));
    return;
  }
  const result=query.get('result');
  if(['saved','added','paused'].includes(result)&&history.state?.sellerVariantResult===location.hash){
    const back=link('Về danh sách sản phẩm',sellerProducts,result==='saved'?'design-action':primary);
    const variant=result==='added'?available.find(v=>String(v.variant_id)===query.get('variant')):null;
    if(result==='saved')sellerResult(page,'Đã lưu loại đang chọn','Giá và tồn kho của loại vừa chọn đã được lưu.',
      link('Tiếp tục chỉnh sản phẩm',detailUrl,primary),back);
    if(result==='added')sellerResult(page,'Đã thêm loại mới',variant
      ?variant.name+' • Giá '+currency(variant.price)+' • Tồn kho: '+variant.stock
      :'Đã thêm phân loại vào '+product.name+'.',back);
    if(result==='paused')sellerResult(page,'Đã ngừng bán loại được chọn','Phân loại vừa chọn đã ngừng nhận lượt mua mới. Lịch sử đơn hàng vẫn được lưu.',back);
    return;
  }
  function showVariantResult(result,variant){
    const hash=sellerProductUrl(id,{detail:1,...(variant?{variant}:{}),result});
    history.pushState({sellerVariantResult:hash},'',hash);
    return render();
  }
  if(query.get('view')==='photo'){
    sellerUploadPage(page,'management/products/'+encodeURIComponent(id)+'/photo',detailUrl,product.thumbnail_url);
    return;
  }
  sellerHeading(page,'Chi tiết sản phẩm',[data.shops[0]?.name,'Sản phẩm',product.name,query.has('add')?'Thêm loại mới':''].filter(Boolean).join(' › '));
  if(query.has('add')){
    const intro=card(),editor=card();
    intro.append(el('h2','',product.name),el('p','','Thêm một tổ hợp màu và đầu kết nối vào sản phẩm này.'));
    const fields=[field('color','Màu'),field('connector','Đầu kết nối'),field('price','Giá bán (đ)','number'),field('stock','Tồn kho','number','0')];
    const form=submitForm(fields,'Lưu loại mới',async input=>{
      const color=input.color.trim(),connector=input.connector.trim();
      if(!color||!connector||color.includes(' / ')||connector.includes(' / '))throw Error('Vui lòng nhập một màu và một đầu kết nối.');
      const name=color+' / '+connector;
      if(available.some(v=>v.name.toLocaleLowerCase('vi')===name.toLocaleLowerCase('vi')))throw Error('Tổ hợp này đã tồn tại.');
      await api(path+'/variants','POST',{name,price:input.price,stock:input.stock});
      const updated=await api(path).catch(()=>null);
      const added=updated?.variants.find(v=>!v.deleted_at&&v.name===name);
      await showVariantResult('added',added?.variant_id||name.replaceAll(' / ',' • '));
    });
    editor.append(el('h2','','Loại mới'),sellerFields(form,fields));
    page.append(intro,editor,sellerActions(link('Quay lại sản phẩm',detailUrl)));
    return;
  }
  const reviews=await api(path+'/ratings');
  const {average,count}=sellerRatingStats(reviews);
  const ratingQuery=new URLSearchParams({product:id,...(selected?{variant:selected.variant_id}:{})});
  const ratingAction=sellerActions(link(count?'★ '+average+' ('+count+')':'Điểm sao','#quan-ly/diem-sao?'+ratingQuery));
  ratingAction.classList.add('seller-product-rating');
  page.append(ratingAction);
  const columns=el('div','management-product-columns'),photo=card(),editor=card();
  photo.append(el('h2','','Ảnh của loại đang chọn'),picture(productVariantImage(product.name,selected,product.thumbnail_url),'thumb',product.name),
    el('p','',selected?.name.replaceAll(' / ',' • ')||'Chưa có phân loại'),
    link('Thay ảnh sản phẩm',sellerProductUrl(id,{view:'photo',...(selected?{variant:selected.variant_id}:{})})));
  editor.append(el('h2','',product.name));
  if(selected){
    editor.append(el('p','store-catalog-note','Giá bán'),el('strong','design-price seller-variant-price',currency(selected.price)));
    const changeVariant=key=>{
      const params={detail:1,variant:key,...(query.has('filter')?{filter:1}:{})};
      location.hash=sellerProductUrl(id,params);
    };
    const options=productOptionPicker(available.map(v=>({variantId:v.variant_id,name:v.name})),changeVariant,(detail.options||[]).map(o=>o.name));
    if(options){options.update(selected.variant_id);editor.append(options.element);}
    const selection=el('div','seller-variant-selection');
    selection.append(el('strong','','Đang chỉnh: '+selected.name.replaceAll(' / ',' • ')),el('p','store-catalog-note','Mã loại: '+(selected.sku||selected.variant_id)+' • Tồn kho: '+selected.stock));
    const edit=card();
    const fields=[field('price','Giá bán (đ)','number',selected.price),field('stock','Tồn kho','number',selected.stock),
      readOnlyField('code','Mã loại',selected.sku||selected.variant_id),readOnlyField('status','Trạng thái',product.status==='APPROVED'?'Đang bán':'Chưa công khai')];
    const form=sellerFields(submitForm(fields,'Lưu loại đang chọn',async input=>{
      await api(path+'/variants/'+selected.variant_id,'PUT',{name:selected.name,price:input.price,stock:input.stock});
      await showVariantResult('saved',selected.variant_id);
    }),fields);
    const actions=sellerActions(form.querySelector('button[type=submit]'),button('Ngừng bán loại này',()=>confirmRemoval(page,{
      title:'Ngừng bán loại đang chọn?',detail:product.name+' • '+selected.name.replaceAll(' / ',' • '),
      warning:'Phân loại này sẽ ngừng nhận lượt mua mới. Các đơn hàng đã đặt vẫn giữ thông tin đã lưu.',
      confirmLabel:'Xác nhận vô hiệu hóa',cancelLabel:'Giữ loại',
      remove:async()=>{await api(path+'/variants/'+selected.variant_id,'DELETE');await showVariantResult('paused',selected.variant_id);}
    }),'design-action seller-danger'));
    form.append(actions);
    edit.append(el('h2','','Chỉnh loại đang chọn'),form);
    editor.append(selection,edit);
    if(!options&&available.length>1&&!query.has('filter')){
      const picker=selectField('variant','Chọn loại',available.map(v=>[v.variant_id,v.name]));
      picker.querySelector('select').value=selected.variant_id;
      picker.onchange=event=>changeVariant(event.target.value);
      editor.insertBefore(picker,selection);
    }
  }
  columns.append(photo,editor);
  page.append(columns,sellerActions(link('Thêm loại mới',sellerProductUrl(id,{add:1}),primary),
    link(query.has('filter')?'Thu gọn bộ lọc':'Tìm / lọc các loại',query.has('filter')?detailUrl:detailUrl+'&filter=1'),
    link('Về danh sách sản phẩm',sellerProducts)));
  if(query.has('filter')){
    page.append(managementTable(available,[
      ['Loại',v=>v.name],['Mã loại',v=>v.variant_id],['Giá bán',v=>currency(v.price)],['Tồn kho',v=>v.stock],
      ['Thao tác',v=>link('Chọn loại',sellerProductUrl(id,{detail:1,variant:v.variant_id}))]
    ]));
  }
  const categories=await api('categories');
  const category=selectField('categoryId','Danh mục',categories.map(c=>[c.categoryId,c.categoryName]));
  category.querySelector('select').value=product.category_id;
  const description=field('description','Mô tả','text',product.description||'');
  description.querySelector('input').required=false;
  const general=el('details','live-card');
  const fields=[field('name','Tên sản phẩm','text',product.name),category,description];
  general.append(el('summary','','Sửa thông tin sản phẩm'),sellerFields(submitForm(fields,'Gửi Admin duyệt',async input=>{
    await api(path,'PUT',input);
    location.hash=sellerProductUrl(id,{submitted:1});
  }),fields));
  page.append(general,productVisibilityButton(page,product));
}

function sellerRatingStats(reviews) {
  const count=reviews.length;
  const average=count?(reviews.reduce((sum,r)=>sum+Number(r.rating),0)/count).toLocaleString('vi-VN',{maximumFractionDigits:1}):'—';
  return {count,average};
}

function sellerUploadPage(page,path,back,preview='') {
  sellerHeading(page,'Upload ảnh','Xem trước ảnh trước khi lưu');
  const panel=card();
  const form=uploadPhoto(path,'Chọn ảnh khác',preview,true,back);
  form.classList.add('seller-photo-upload');
  const file=form.querySelector('input[type=file]'), save=form.querySelector('button[type=submit]');
  const prompt=file.closest('label');
  prompt.classList.add('visually-hidden');
  file.tabIndex=-1;
  save.disabled=true;
  file.addEventListener('change',()=>{save.disabled=!file.files.length;});
  const actions=sellerActions(button('Chọn ảnh khác',()=>file.click()),save);
  form.querySelector('.upload-failure').before(actions);
  panel.append(el('h2','','Ảnh đã chọn'),form);
  page.append(panel,sellerActions(link('Quay lại',back)));
}

async function sellerProfilePage(page,query,shop) {
  if(shop?.restriction==='close'&&query.get('close')==='done'){
    sellerHeading(page,'Đã đóng cửa hàng',shop.name+' • Đã ngừng hoạt động');
    page.append(el('p','rating-notice','Cửa hàng đã ngừng bán. Bạn vẫn có thể xem đơn cũ và lịch sử giao dịch.'),
      sellerActions(link('Xem lịch sử ví','#quan-ly/vi'),link('Về hồ sơ Seller',sellerProfile)));
    return;
  }
  const storeProfile=shop!==undefined;
  const back=storeProfile?sellerShopProfile:sellerProfile;
  if(storeProfile&&query.get('preview')==='1'&&shop.status==='ACTIVE'){
    const products=(await api('products')).filter(product=>String(product.storeId)===String(shop.store_id));
    sellerHeading(page,'Xem trước cửa hàng công khai',shop.name+' • Bản xem trước cho Seller');
    const summary=card(), catalog=card(), list=el('ul','seller-public-preview-products');
    summary.append(el('h2','',shop.name),el('p','',[shop.description,shop.store_address].filter(Boolean).join(' • ')));
    for(const product of products)list.append(el('li','',product.name+' • '+currency(product.minPrice)));
    catalog.append(el('h2','','Sản phẩm hiển thị'),products.length?list:el('p','','Chưa có sản phẩm công khai.'));
    page.append(summary,catalog,sellerActions(link('Về hồ sơ shop',back,primary),link('Quản lý sản phẩm',sellerProducts)));
    return;
  }
  if(query.has('saved')){
    sellerResult(page,'Đã lưu thay đổi','Thông tin của bạn đã được cập nhật.',
      link('Về tổng quan','#quan-ly',primary),link('Hồ sơ shop',sellerShopProfile));
    return;
  }
  if(!storeProfile&&query.get('view')==='photo'){
    sellerUploadPage(page,'photo',back,'api/shop/photo');
    return;
  }
  const panel=card(), a=await api('sessions');
  sellerHeading(page,storeProfile?'Hồ sơ cửa hàng':'Hồ sơ Seller',storeProfile?'UniGear • DEMO_VND':'Vai trò SELLER cố định • Một tài khoản / một shop');
  const fields=storeProfile?[
    field('name','Tên shop','text',shop.name),field('description','Mô tả','text',shop.description||''),
    field('address','Địa chỉ','text',shop.store_address),field('phone','Điện thoại','tel',shop.phone||''),
    readOnlyField('approval','Trạng thái duyệt • chỉ đọc',shop.status==='ACTIVE'?'APPROVED':shopStatus(shop)),readOnlyField('owner','Chủ sở hữu • chỉ đọc',a.email),
    readOnlyField('province','Tỉnh/thành',shop.province),readOnlyField('category','Ngành hàng',shop.category)
  ]:[
    field('name','Họ tên','text',a.name),field('phone','Điện thoại','tel',a.phone||''),
    readOnlyField('email','Email',a.email),readOnlyField('role','Vai trò • chỉ đọc',a.role),
    field('current','Mật khẩu hiện tại','password'),field('password','Mật khẩu mới','password')
  ];
  if(storeProfile)fields[1].querySelector('input').required=false;
  else{
    fields[4].querySelector('input').required=false;
    const password=fields[5].querySelector('input');
    Object.assign(password,{required:false,minLength:8,placeholder:'Để trống nếu không đổi',autocomplete:'new-password'});
  }
  if(shop?.restriction)for(const wrapper of fields)wrapper.querySelector('input').readOnly=true;
  const form=sellerFields(submitForm(fields,'Lưu hồ sơ',async input=>{
    if(storeProfile){
      const {name,description,address,phone}=input;
      await api('shop/store-profile','PUT',{name,description,address,phone});
    }else{
      if(input.password){
        if(!input.current)throw Error('Nhập mật khẩu hiện tại để đổi mật khẩu.');
        await api('shop/password','PUT',{current:input.current,password:input.password});
      }
      await api('shop/profile','PUT',{name:input.name,phone:input.phone});
      account=await api('sessions');
    }
    location.hash=back+'?saved=1';
  }),fields);
  const save=form.querySelector('button[type=submit]');
  save.setAttribute('form','seller-profile-form');
  form.id='seller-profile-form';
  if(shop?.restriction)save.disabled=true;
  panel.append(el('h2','','Thông tin'),form);
  page.append(panel);
  const actions=sellerActions(save);
  actions.classList.add('seller-profile-actions');
  if(storeProfile){
    const photos=card();
    photos.append(el('h2','','Logo / ảnh bìa'),el('p','','Ảnh cửa hàng chưa được hỗ trợ trong bản này.'));
    page.append(photos);
    if(shop.status==='ACTIVE')actions.append(link('Xem cửa hàng công khai',back+'?preview=1'));
    page.append(actions);
    if(shop.status==='ACTIVE'&&!shop.restriction)page.append(sellerActions(shopAvailabilityButton(page,shop,'close')));
  }else{
    actions.append(link('Ảnh đại diện',back+'?view=photo'));
    page.append(actions);
  }
}
