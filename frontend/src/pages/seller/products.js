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
    sellerResult(page,'Đã gửi sản phẩm duyệt','Quản trị viên sẽ kiểm tra trước khi sản phẩm được công khai.',...controls);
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
    const version=field('version','Phiên bản (nếu có)','text',draft.version||''), color=field('color','Màu sắc (nếu có)','text',draft.color||'');
    for(const [option,example] of [[version,'Ví dụ: 256GB'],[color,'Ví dụ: Đen']]){
      const input=option.querySelector('input');
      input.required=false;input.maxLength=100;input.placeholder=example;
    }
    const fields=[version,color,field('price','Giá bán (đ)','number',draft.price||''),field('stock','Tồn kho','number',draft.stock??'')];
    for(const wrapper of fields.slice(2))wrapper.querySelector('input').min=0;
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
      const {name,categoryId,description,price,stock}=input, options={};
      if(input.version.trim())options['Phiên bản']=input.version.trim();
      if(input.color.trim())options['Màu sắc']=input.color.trim();
      const listing={name,categoryId,description,price,stock,options};
      let payload=listing;
      if(file.files[0]){
        payload=new FormData();
        payload.append('listing',new Blob([JSON.stringify(listing)],{type:'application/json'}));
        payload.append('file',file.files[0]);
      }
      const result=await api('shop/products','POST',payload);
      try{localStorage.removeItem(draftKey);}catch{}
      location.hash=sellerProducts+'?submitted='+result.id;
    });
    const generalGrid=el('div','registration-grid'), firstGrid=el('div','registration-grid');
    generalGrid.append(name,category,description);
    firstGrid.append(...fields);
    general.append(el('h2','','Thông tin chung'),generalGrid);
    const choosePhoto=el('button','design-action','Tải ảnh sản phẩm / loại');
    choosePhoto.type='button';
    choosePhoto.onclick=()=>file.click();
    first.append(el('h2','','Loại đầu tiên'),el('p','','Bạn thêm được các phiên bản và màu khác sau khi tạo sản phẩm.'),firstGrid,file,sellerActions(choosePhoto),fileStatus);
    const submit=form.querySelector('button[type=submit]');
    const status=el('p','receipt-notice');
    status.hidden=true;
    status.setAttribute('role','status');
    const save=button('Lưu nháp',()=>{
      const values=Object.fromEntries(new FormData(form));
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
  const products=data.products.map(p=>({...p,statusLabel:productLabels[p.status]}));
  const list=managementTable(products,[
    ['Sản phẩm',p=>p.name],['Danh mục',p=>p.category_name],
    ['Trạng thái',p=>p.statusLabel],['Giá từ',p=>currency(p.minPrice)],
    ['Thao tác',p=>link('Sửa',sellerProductUrl(p.product_id,{detail:1}))],
    ['Điểm sao',p=>{
      const entry=ratings.get(String(p.product_id));
      if(!(entry?.ratings>0))return '—';
      const label='★ '+Number(entry.stars).toLocaleString('vi-VN',{minimumFractionDigits:1,maximumFractionDigits:1});
      return link(label,'#quan-ly/diem-sao?product='+p.product_id,'design-action');
    }]
  ],[['category_name','Danh mục'],['statusLabel','Trạng thái']],null,true,{
    placeholder:'Tên, danh mục, mã sản phẩm',
    ...(products.some(p=>p.created_at)?{dateKey:'created_at',datePosition:2,dateLabels:['Ngày tạo từ','Ngày tạo đến']}:{}),
    sorts:[['recent','Mã sản phẩm giảm'],['name','Tên tăng dần']],
    sort:(a,b,key)=>key==='name'?a.name.localeCompare(b.name,'vi'):b.product_id-a.product_id
  });
  list.classList.add('seller-product-list');
  page.append(list,sellerActions(link('Thêm sản phẩm',sellerProducts+'?new=1',primary)));
}

async function sellerProductDetail(page,data,id,query) {
  const path='shop/management/products/'+encodeURIComponent(id);
  const detail=await api(path),product=detail.product;
  const available=detail.variants.filter(v=>!v.deleted_at);
  const selected=available.find(v=>[String(v.variant_id),v.name.replaceAll(' / ',' • ')].includes(query.get('variant')))||available[0];
  const detailUrl=sellerProductUrl(id,{detail:1,...(selected?{variant:selected.variant_id}:{})});
  if(query.has('submitted')){
    sellerResult(page,'Đã gửi sản phẩm duyệt','Quản trị viên sẽ kiểm tra trước khi sản phẩm được công khai.',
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
    sellerUploadPage(page,path+'/photo?variant='+(selected?.variant_id||''),detailUrl,productVariantImage(product.name,selected,product.thumbnail_url));
    return;
  }
  sellerHeading(page,'Chi tiết sản phẩm',[data.shops[0]?.name,'Sản phẩm',product.name,query.has('add')?'Thêm loại mới':''].filter(Boolean).join(' › '));
  if(query.has('add')&&detail.options.length){
    const intro=card(),editor=card();
    const groups=detail.options.map(option=>option.name);       // e.g. ['Phiên bản','Màu sắc']
    intro.append(el('h2','',product.name),el('p','','Mỗi loại chọn một giá trị cho: '+groups.join(', ')+'. Giá trị mới được thêm vào nhóm.'));
    const choices=detail.options.map((option,index)=>{
      const choice=field('option'+index,option.name);
      choice.querySelector('input').placeholder='Đang có: '+option.values.join(', ');
      return choice;
    });
    const fields=[...choices,field('price','Giá bán (đ)','number'),field('stock','Tồn kho','number','0')];
    for(const wrapper of fields.slice(-2))wrapper.querySelector('input').min=0;
    const form=submitForm(fields,'Lưu loại mới',async input=>{
      const options=Object.fromEntries(groups.map((name,index)=>[name,input['option'+index].trim()]));
      const updated=await api(path+'/variants','POST',{options,price:input.price,stock:input.stock});
      await showVariantResult('added',Math.max(...updated.variants.map(v=>v.variantId)));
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
  // A product without option groups has a single version, so there is nothing to choose between
  page.append(columns,sellerActions(...(detail.options.length?[link('Thêm loại mới',sellerProductUrl(id,{add:1}),primary)]:[]),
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
  // The API sends a rejected product back to the review queue when its seller saves it; other products keep their status
  const rejected=product.status==='REJECTED';
  general.append(el('summary','','Sửa thông tin sản phẩm'),sellerFields(submitForm(fields,rejected?'Gửi Admin duyệt lại':'Lưu thông tin',async input=>{
    await api(path,'PUT',input);
    if(rejected){location.hash=sellerProductUrl(id,{submitted:1});return;}
    await render();
    tell('Đã lưu thông tin sản phẩm.');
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
  const form=uploadPhoto(path,'Chọn ảnh khác',preview,back);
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
  const storeProfile=shop!==undefined;
  const back=storeProfile?sellerShopProfile:sellerProfile;
  if(storeProfile&&query.get('preview')==='1'){
    const products=(await api('products')).filter(product=>product.storeId===shop.store_id);
    sellerHeading(page,'Xem trước cửa hàng công khai',shop.name+' • Bản xem trước cho Seller');
    const summary=card(), catalog=card(), list=el('ul','seller-public-preview-products');
    summary.append(el('h2','',shop.name),el('p','',shop.store_address));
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
  const a=await api('sessions');
  sellerHeading(page,storeProfile?'Hồ sơ cửa hàng':'Hồ sơ Seller',storeProfile?'UniGear • DEMO_VND':'Vai trò SELLER cố định • Một tài khoản / một shop');
  const fields=storeProfile?[
    field('name','Tên shop','text',shop.name),field('phone','Điện thoại','tel',shop.phone||''),
    field('address','Địa chỉ','text',shop.store_address),
    readOnlyField('approval','Trạng thái • chỉ đọc',shopStatus(shop)),readOnlyField('owner','Chủ sở hữu • chỉ đọc',a.email)
  ]:[
    field('name','Họ tên','text',a.name),field('phone','Điện thoại','tel',a.phone||''),
    readOnlyField('email','Email',a.email),readOnlyField('role','Vai trò • chỉ đọc',a.role),
    field('current','Mật khẩu hiện tại','password'),field('password','Mật khẩu mới','password')
  ];
  if(!storeProfile){
    fields[4].querySelector('input').required=false;
    const password=fields[5].querySelector('input');
    Object.assign(password,{required:false,minLength:8,placeholder:'Để trống nếu không đổi',autocomplete:'new-password'});
  }
  page.append(managementForm(fields,'Lưu hồ sơ',async input=>{
    if(storeProfile)await api('shop/store-profile','PUT',{name:input.name,address:input.address,phone:input.phone});
    else{
      if(input.password){
        if(!input.current)throw Error('Nhập mật khẩu hiện tại để đổi mật khẩu.');
        await api('shop/password','PUT',{current:input.current,password:input.password});
      }
      await api('shop/profile','PUT',{name:input.name,phone:input.phone});
      account=await api('sessions');
    }
    location.hash=back+'?saved=1';
  },storeProfile?[link('Xem cửa hàng công khai',back+'?preview=1')]:[]));
}
