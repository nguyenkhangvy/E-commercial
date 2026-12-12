function adminAccountPage(page,data,query){
  const user=data.accounts.find(a=>String(a.user_id)===(query.get('id')||query.get('account'))||a.email===query.get('account'));
  const inactive=query.get('inactive')==='1';
  const url=user?'#quan-ly/chi-tiet-tai-khoan?id='+user.user_id:adminAccounts;
  if(user){
    const shop=data.shops.find(s=>String(s.owner_id)===String(user.user_id));
    const statusPath='shop/accounts/'+user.user_id+'/status';
    const canDisable=String(user.user_id)!==String(account.id)&&user.status==='ACTIVE';
    if(query.has('disable')&&canDisable){
      managementHeading(page,'Vô hiệu hóa tài khoản '+user.full_name);
      page.append(el('p','rating-notice','Vô hiệu hóa quyền truy cập của tài khoản. Lịch sử đơn và giao dịch được giữ nguyên.'),
        managementForm([readOnlyField('target','Đối tượng',accountCode(user.user_id)+' • '+user.full_name+' • '+user.code)],
          'Xác nhận và ghi audit',async()=>{
            await api(statusPath,'PUT',{action:'disable'});
            location.hash=adminAccounts+'?inactive=1';
            tell('Đã vô hiệu hóa tài khoản.');
          },[link('Hủy',url)]));
      return;
    }
    const fields=[
      readOnlyField('name','Họ tên',user.full_name),readOnlyField('email','Email',user.email),
      readOnlyField('phone','Điện thoại',user.phone),readOnlyField('role','Vai trò',user.code),
      ...(user.code==='SELLER'?[readOnlyField('shop','Cửa hàng • chỉ đọc',shop?.name||'Chưa có cửa hàng')]:[]),
      readOnlyField('status','Trạng thái',user.status),
      ...(user.code==='SELLER'?[readOnlyField('wallet','Ví','DEMO_VND')]:[])
    ];
    managementHeading(page,'Chi tiết tài khoản '+({CUSTOMER:'Customer',SELLER:'Seller',ADMIN:'Admin'})[user.code],
      accountCode(user.user_id));
    if(user.code==='CUSTOMER')page.append(el('p','rating-notice','Vô hiệu hóa tài khoản sẽ giữ lại lịch sử đơn hàng và giao dịch.'));
    const info=card(),grid=el('div','registration-grid live-form');
    grid.append(...fields);
    info.append(el('h2','','Thông tin'),grid);
    const actions=sellerActions(link('Về danh sách',adminAccounts));
    if(canDisable)actions.prepend(link('Vô hiệu hóa',url+'&disable=1','design-action seller-danger'));
    if(['CUSTOMER','SELLER'].includes(user.code))actions.append(link('Xem ví',adminWallet+'?wallet='+user.user_id));
    if(!shop&&String(user.user_id)!==String(account.id)&&['CUSTOMER','ADMIN'].includes(user.code)){
      const to=user.code==='CUSTOMER'?'ADMIN':'CUSTOMER';
      actions.append(button('Đổi vai trò thành '+to,async()=>{
        if(!confirm('Đổi vai trò của '+user.full_name+' thành '+to+'?'))return;
        await api('shop/accounts/'+user.user_id+'/role','PUT',{role:to});
        tell('Đã đổi vai trò.');await render();
      }));
    }
    if(shop)actions.append(link('Xem shop','#quan-ly/chi-tiet-cua-hang?id='+shop.store_id));
    page.append(info,actions);
    if(user.code==='ADMIN')page.append(el('p','rating-notice','Tài khoản quản trị sàn không có ví demo.'));
    return;
  }
  if(query.has('id')||query.has('account')){
    page.append(title('Không tìm thấy tài khoản'),link('Về danh sách',adminAccounts));return;
  }
  managementHeading(page,inactive?'Tài khoản đã vô hiệu hóa':'Quản lý tài khoản');
  const rows=data.accounts.filter(a=>inactive?a.status==='DISABLED':a.status!=='DISABLED')
    .map(a=>({...a,reference:accountCode(a.user_id)}));
  const showDates=!inactive&&rows.some(a=>a.created_at);
  const list=managementTable(rows,[
    ['Tài khoản',a=>a.full_name+' • '+a.email],['Vai trò',a=>a.code],['Trạng thái',a=>a.status],
    ...(showDates?[['Ngày tạo',a=>a.created_at?new Date(a.created_at).toLocaleDateString('vi-VN'):'—']]:[]),
    ['Thao tác',a=>inactive?button('Khôi phục',async()=>{
      await api('shop/accounts/'+a.user_id+'/status','PUT',{action:'enable'});
      location.hash=adminAccounts;
      tell('Đã khôi phục tài khoản.');
    }):link('Chi tiết','#quan-ly/chi-tiet-tai-khoan?id='+a.user_id,'design-action seller-table-action')]
  ],inactive?[]:[['code','Vai trò'],['status','Trạng thái']],null,!inactive,inactive?undefined:{
    feedback:true,placeholder:'Tên, email, số điện thoại, mã tài khoản',
    ...(showDates?{dateKey:'created_at',datePosition:2,dateLabels:['Ngày tạo từ','Ngày tạo đến']}:{}),
    sorts:[['recent',showDates?'Ngày tạo giảm → Tên tăng':'Mã tài khoản giảm'],['name','Tên tăng dần']],
    sort:(a,b,key)=>key==='name'?a.full_name.localeCompare(b.full_name,'vi'):
      showDates?(new Date(b.created_at)-new Date(a.created_at)||a.full_name.localeCompare(b.full_name,'vi')):b.user_id-a.user_id
  });
  list.classList.add('admin-account-list');
  page.append(list);
  page.append(inactive?sellerActions(link('Về danh sách',adminAccounts)):
    sellerActions(link('Tạo tài khoản','#quan-ly/tao-tai-khoan',primary),link('Tài khoản đã vô hiệu',adminAccounts+'?inactive=1')));
}

async function adminProfilePage(page){
  const user=await api('sessions');
  const current=field('current','Mật khẩu hiện tại','password'), password=field('password','Mật khẩu mới','password');
  current.querySelector('input').required=false;
  Object.assign(password.querySelector('input'),{required:false,minLength:8,autocomplete:'new-password',placeholder:'Để trống nếu không đổi'});
  managementHeading(page,'Hồ sơ Admin');
  page.append(el('p','rating-notice','Admin quản lý hoạt động sàn.'),
    managementForm([field('name','Họ tên','text',user.name),readOnlyField('email','Email',user.email),
      field('phone','Điện thoại','tel',user.phone||''),readOnlyField('role','Vai trò • chỉ đọc',user.role),current,password],
    'Lưu hồ sơ',async values=>{
      if(values.password){
        if(!values.current)throw Error('Nhập mật khẩu hiện tại để đổi mật khẩu.');
        await api('shop/password','PUT',{current:values.current,password:values.password});
      }
      await api('shop/profile','PUT',{name:values.name,phone:values.phone});
      account=await api('sessions');
      location.hash='#quan-ly';
      tell('Đã lưu hồ sơ Admin.');
    }));
}

async function adminProductPage(page,data,query){
  const id=query.get('product'), model=data.products.find(p=>String(p.product_id)===id);
  const back=link('Về danh sách sản phẩm',sellerProducts);
  if(id&&!model){page.append(title('Không tìm thấy sản phẩm'),back);return;}
  const listUrl=params=>sellerProducts+'?'+new URLSearchParams(params);
  const productUrl=(params={})=>listUrl({product:id,...params});
  if(query.has('new')||query.get('view')==='edit'){
    const categories=await api('categories'), path=model?'shop/management/products/'+id:'';
    const product=model?(await api(path)).product:null;
    const shops=data.shops.filter(s=>s.status==='ACTIVE');
    if(!model&&!shops.length){page.append(title('Chưa có cửa hàng hoạt động'),back);return;}
    managementHeading(page,'Tạo / sửa sản phẩm quản trị');
    const category=selectField('categoryId','Danh mục',categories.map(c=>[c.categoryId,c.categoryName]));
    if(product)category.querySelector('select').value=product.category_id;
    const fields=[product?readOnlyField('store','Shop sở hữu',model.shop):
      selectField('store','Shop sở hữu',shops.map(s=>[s.store_id,s.name])),
      field('name','Tên sản phẩm','text',product?.name||''),category];
    if(product){
      const description=field('description','Mô tả','text',product.description||'');
      description.querySelector('input').required=false;
      fields.push(description,readOnlyField('status','Trạng thái',product.status));
    }else fields.push(field('variant','Tên phân loại'),field('price','Giá bán (đ)','number'),field('stock','Tồn kho','number','0'));
    page.append(managementForm(fields,'Lưu sản phẩm',async values=>{
      const {name,description,categoryId,variant,price,stock,store}=values;
      if(product)await api(path,'PUT',{name,description,categoryId});
      else await api('shop/admin/stores/'+store+'/products','POST',{name,variant,price,stock,categoryId});
      location.hash=product?productUrl():sellerProducts;
      tell('Đã lưu sản phẩm.');
    },[product?link('Xem loại sản phẩm',productUrl()):back]));
    return;
  }
  if(!model){
    managementHeading(page,'Kiểm duyệt sản phẩm');
    const products=data.products.map(p=>({...p,visibility:p.status==='APPROVED'?'Đang bán':'Chưa công khai',
      displayStatus:p.status==='PENDING'?'PENDING_REVIEW':p.status}));
    page.append(managementTable(products,[
      ['Sản phẩm',p=>'PR-'+String(p.product_id).padStart(3,'0')+' • '+p.name],['Shop',p=>p.shop],
      ['Danh mục',p=>p.category_name],['Trạng thái',p=>p.displayStatus],
      ['Thao tác',p=>link('Kiểm tra',listUrl({product:p.product_id}),'design-action seller-table-action')]
    ],[['category_name','Danh mục'],['shop','Shop'],['displayStatus','Trạng thái duyệt'],['visibility','Hiển thị']],null,true,{
      feedback:true,placeholder:'Tên sản phẩm, mã, shop',sorts:[['old','Mã sản phẩm tăng → Tên tăng'],['new','Mã sản phẩm giảm']],
      sort:(a,b,key)=>(key==='new'?-1:1)*(a.product_id-b.product_id)
    }));
    if(data.shops.some(s=>s.status==='ACTIVE'))page.append(sellerActions(link('Thêm sản phẩm theo quyền quản trị',listUrl({new:1}),primary)));
    return;
  }
  const path='shop/management/products/'+id;
  const {product,variants,options:groups}=await api(path);
  const available=variants.filter(v=>!v.deleted_at);
  const selected=available.find(v=>[String(v.variant_id),v.name.replaceAll(' / ',' • ')].includes(query.get('variant')))||available[0];
  const selector=selected?{variant:selected.variant_id}:{};
  const detail=productUrl(selector);
  if(query.get('view')==='reject'&&product.status==='PENDING'){
    managementHeading(page,'Sản phẩm bị từ chối',product.name+' • '+model.shop);
    page.append(el('p','rating-notice','Sản phẩm sẽ chuyển sang trạng thái từ chối và không được công khai.'),
      managementForm([readOnlyField('product','Sản phẩm',product.name)],'Xác nhận từ chối',async()=>{
        await api('shop/products/'+id,'POST',{action:'reject'});
        location.hash=detail;
        tell('Đã từ chối sản phẩm.');
      },[link('Quay lại kiểm tra',detail)]));
    return;
  }
  managementHeading(page,'Chi tiết sản phẩm',['Sản phẩm',model.shop,product.name].join(' › '));
  const columns=el('div','management-product-columns'), image=card(), info=card();
  image.append(el('h2','','Ảnh đang chọn'),picture(productVariantImage(product.name,selected,product.thumbnail_url),'thumb',product.name));
  info.append(el('h2','',product.name));
  if(product.description)info.append(el('p','store-catalog-note',product.description));
  if(selected){
    const variantLabel=selected.name.replaceAll(' / ',' • ');
    image.append(el('p','',variantLabel),el('div',selected.stock>0?'receipt-notice':'rating-notice',selected.stock>0?'CÒN HÀNG':'TẠM HẾT HÀNG'));
    info.append(el('p','store-catalog-note','Giá bán'),el('strong','design-price seller-variant-price',currency(selected.price)));
    const choose=key=>{location.hash=productUrl({variant:key});};
    const picker=productOptionPicker(available.map(v=>({variantId:v.variant_id,name:v.name})),choose,(groups||[]).map(o=>o.name));
    if(picker){picker.update(selected.variant_id);info.append(picker.element);}
    else if(available.length>1){
      const menu=selectField('variant','Phân loại',available.map(v=>[v.variant_id,v.name]));
      menu.querySelector('select').value=selected.variant_id;
      menu.onchange=e=>choose(e.target.value);
      info.append(menu);
    }
    const selectedInfo=el('div','seller-variant-selection');
    selectedInfo.append(el('strong','','Đã chọn: '+variantLabel),
      el('p','store-catalog-note','Mã loại: '+(selected.sku||selected.variant_id)+' • Tồn kho: '+selected.stock));
    info.append(selectedInfo);
    if(!Number(selected.stock))info.append(el('p','rating-notice','Loại đang chọn đã hết hàng. Bạn có thể chọn màu hoặc đầu kết nối khác.'));
  }else info.append(el('p','','Chưa có phân loại đang bán.'));
  info.append(el('p','management-view-notice','CHẾ ĐỘ ADMIN • XEM THÔNG TIN'));
  columns.append(image,info);
  const general=card();
  general.append(el('h2','','Thông tin chung'),el('p','','Cửa hàng: '+model.shop+' • Danh mục: '+model.category_name));
  const review=card();
  review.append(el('h2','','Xét duyệt sản phẩm'),el('p','','Trạng thái: '+(labels[product.status]||product.status)));
  const actions=sellerActions(link('Sửa thông tin sản phẩm',productUrl({...selector,view:'edit'})),back);
  if(product.status==='PENDING'){
    actions.prepend(button('Duyệt sản phẩm',async()=>{
      await api('shop/products/'+id,'POST',{action:'approve'});
      await render();
      tell('Đã duyệt sản phẩm.');
    },primary),link('Yêu cầu bổ sung',productUrl({...selector,view:'reject'})));
  }
  if(product.status==='APPROVED')actions.append(productVisibilityButton(page,product));
  if(product.status==='HIDDEN')actions.append(button('Khôi phục sản phẩm',async()=>{
    await api(path+'/visibility','PUT',{action:'restore'});
    await render();
    tell('Đã khôi phục sản phẩm.');
  }));
  review.append(actions);
  page.append(columns,general,review);
}
