function adminAccountPage(page,data,query){
  const user=data.accounts.find(a=>String(a.user_id)===(query.get('id')||query.get('account'))||a.email===query.get('account'));
  const inactive=query.get('inactive')==='1';
  const url=user?'#quan-ly/chi-tiet-tai-khoan?id='+user.user_id:adminAccounts;
  if(user){
    const shop=data.shops.find(s=>String(s.owner_id)===String(user.user_id));
    const statusPath='shop/accounts/'+user.user_id+'/status';
    const canDisable=String(user.user_id)!==String(account.id)&&user.status==='ACTIVE';
    if(query.has('disable')&&canDisable){
      managementHeading(page,'Khóa tài khoản '+user.full_name);
      page.append(el('p','rating-notice','Người dùng sẽ không đăng nhập được nữa. Đơn hàng và giao dịch được giữ nguyên.'),
        managementForm([readOnlyField('target','Tài khoản',user.full_name+' • '+user.email)],
          'Khóa tài khoản',async()=>{
            await api(statusPath,'PUT',{action:'disable'});
            location.hash=adminAccounts+'?inactive=1';
            tell('Đã khóa tài khoản.');
          },[link('Hủy',url)]));
      return;
    }
    const fields=[
      readOnlyField('name','Họ tên',user.full_name),readOnlyField('email','Email',user.email),
      readOnlyField('phone','Số điện thoại',user.phone),readOnlyField('role','Vai trò',labels[user.code]),
      ...(user.code==='SELLER'?[readOnlyField('shop','Cửa hàng',shop?.name||'Chưa có cửa hàng')]:[]),
      readOnlyField('status','Trạng thái',labels[user.status])
    ];
    managementHeading(page,user.full_name,accountCode(user.user_id)+' • '+labels[user.code]);
    const info=card(),grid=el('div','registration-grid live-form');
    grid.append(...fields);
    info.append(el('h2','','Thông tin'),grid);
    const actions=sellerActions(link('Về danh sách',adminAccounts));
    if(canDisable)actions.prepend(link('Khóa tài khoản',url+'&disable=1','design-action seller-danger'));
    if(['CUSTOMER','SELLER'].includes(user.code))actions.append(link('Xem ví',adminWallet+'?wallet='+user.user_id));
    if(!shop&&String(user.user_id)!==String(account.id)&&['CUSTOMER','ADMIN'].includes(user.code)){
      const to=user.code==='CUSTOMER'?'ADMIN':'CUSTOMER';
      actions.append(button('Chuyển thành '+labels[to].toLocaleLowerCase('vi'),async()=>{
        if(!confirm('Chuyển '+user.full_name+' thành '+labels[to].toLocaleLowerCase('vi')+'?'))return;
        await api('shop/accounts/'+user.user_id+'/role','PUT',{role:to});
        tell('Đã đổi vai trò.');await render();
      }));
    }
    if(shop)actions.append(link('Xem shop','#quan-ly/chi-tiet-cua-hang?id='+shop.store_id));
    page.append(info,actions);
    return;
  }
  if(query.has('id')||query.has('account')){
    page.append(title('Không tìm thấy tài khoản'),link('Về danh sách',adminAccounts));return;
  }
  managementHeading(page,inactive?'Tài khoản đã khóa':'Quản lý tài khoản');
  const rows=data.accounts.filter(a=>inactive?a.status==='DISABLED':a.status!=='DISABLED')
    .map(a=>({...a,reference:accountCode(a.user_id)}));
  const showDates=!inactive&&rows.some(a=>a.created_at);
  const list=managementTable(rows,[
    ['Tài khoản',a=>a.full_name+' • '+a.email],['Vai trò',a=>labels[a.code]],['Trạng thái',a=>labels[a.status]],
    ...(showDates?[['Ngày tạo',a=>a.created_at?new Date(a.created_at).toLocaleDateString('vi-VN'):'—']]:[]),
    ['Thao tác',a=>inactive?button('Mở khóa',async()=>{
      await api('shop/accounts/'+a.user_id+'/status','PUT',{action:'enable'});
      location.hash=adminAccounts;
      tell('Đã mở khóa tài khoản.');
    }):link('Chi tiết','#quan-ly/chi-tiet-tai-khoan?id='+a.user_id,'design-action seller-table-action')]
  ],inactive?[]:[['code','Vai trò'],['status','Trạng thái']],null,!inactive,inactive?undefined:{
    feedback:true,placeholder:'Tên, email, số điện thoại, mã tài khoản',
    ...(showDates?{dateKey:'created_at',datePosition:2,dateLabels:['Ngày tạo từ','Ngày tạo đến']}:{}),
    sorts:[['recent','Mới nhất'],['name','Tên A → Z']],
    sort:(a,b,key)=>key==='name'?a.full_name.localeCompare(b.full_name,'vi'):
      showDates?(new Date(b.created_at)-new Date(a.created_at)||a.full_name.localeCompare(b.full_name,'vi')):b.user_id-a.user_id
  });
  list.classList.add('admin-account-list');
  page.append(list);
  page.append(inactive?sellerActions(link('Về danh sách',adminAccounts)):
    sellerActions(link('Tạo tài khoản','#quan-ly/tao-tai-khoan',primary),link('Tài khoản đã khóa',adminAccounts+'?inactive=1')));
}

async function adminProfilePage(page){
  const user=await api('sessions');
  const current=field('current','Mật khẩu hiện tại','password'), password=field('password','Mật khẩu mới','password');
  current.querySelector('input').required=false;
  Object.assign(password.querySelector('input'),{required:false,minLength:8,autocomplete:'new-password',placeholder:'Để trống nếu không đổi'});
  managementHeading(page,'Hồ sơ của tôi');
  page.append(managementForm([field('name','Họ tên','text',user.name),readOnlyField('email','Email',user.email),
      field('phone','Số điện thoại','tel',user.phone||''),current,password],
    'Lưu hồ sơ',async values=>{
      if(values.password){
        if(!values.current)throw Error('Nhập mật khẩu hiện tại để đổi mật khẩu.');
        await api('shop/password','PUT',{current:values.current,password:values.password});
      }
      await api('shop/profile','PUT',{name:values.name,phone:values.phone});
      account=await api('sessions');
      location.hash='#quan-ly';
      tell('Đã lưu hồ sơ.');
    }));
}

async function adminProductPage(page,data,query){
  const id=query.get('product'), model=data.products.find(p=>String(p.product_id)===id);
  const back=link('Về danh sách sản phẩm',sellerProducts);
  if(id&&!model){page.append(title('Không tìm thấy sản phẩm'),back);return;}
  const listUrl=params=>sellerProducts+'?'+new URLSearchParams(params);
  const productUrl=(params={})=>listUrl({product:id,...params});
  if(!model){
    managementHeading(page,'Quản lý sản phẩm');
    const products=data.products.map(p=>({...p,displayStatus:productLabels[p.status]}));
    page.append(managementTable(products,[
      ['Sản phẩm',p=>'PR-'+String(p.product_id).padStart(3,'0')+' • '+p.name],['Shop',p=>p.shop],
      ['Danh mục',p=>p.category_name],['Trạng thái',p=>p.displayStatus],
      ['Thao tác',p=>link('Xem',listUrl({product:p.product_id}),'design-action seller-table-action')]
    ],[['category_name','Danh mục'],['shop','Shop'],['displayStatus','Trạng thái duyệt']],null,true,{
      feedback:true,placeholder:'Tên sản phẩm, mã, shop',sorts:[['old','Cũ nhất'],['new','Mới nhất']],
      sort:(a,b,key)=>(key==='new'?-1:1)*(a.product_id-b.product_id)
    }));
    return;
  }
  const path='shop/management/products/'+id;
  const {product,variants,options:groups}=await api(path);
  const available=variants.filter(v=>!v.deleted_at);
  const selected=available.find(v=>[String(v.variant_id),v.name.replaceAll(' / ',' • ')].includes(query.get('variant')))||available[0];
  const selector=selected?{variant:selected.variant_id}:{};
  const detail=productUrl(selector);
  if(query.get('view')==='reject'&&product.status==='PENDING'){
    managementHeading(page,'Từ chối sản phẩm',product.name+' • '+model.shop);
    page.append(el('p','rating-notice','Sản phẩm sẽ không được hiển thị. Người bán có thể sửa và gửi duyệt lại.'),
      managementForm([readOnlyField('product','Sản phẩm',product.name)],'Xác nhận từ chối',async()=>{
        await api('shop/products/'+id,'POST',{action:'reject'});
        location.hash=detail;
        tell('Đã từ chối sản phẩm.');
      },[link('Quay lại',detail)]));
    return;
  }
  managementHeading(page,'Chi tiết sản phẩm',['Sản phẩm',model.shop,product.name].join(' › '));
  const columns=el('div','management-product-columns'), image=card(), info=card();
  image.append(picture(productVariantImage(product.name,selected,product.thumbnail_url),'thumb',product.name));
  info.append(el('h2','',product.name));
  if(product.description)info.append(el('p','store-catalog-note',product.description));
  if(selected){
    const variantLabel=selected.name.replaceAll(' / ',' • ');
    image.append(el('p','',variantLabel),el('div',selected.stock>0?'receipt-notice':'rating-notice',selected.stock>0?'Còn hàng':'Tạm hết hàng'));
    info.append(el('strong','design-price seller-variant-price',currency(selected.price)));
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
    selectedInfo.append(el('strong','',variantLabel),
      el('p','store-catalog-note','Còn '+selected.stock+' sản phẩm'));
    info.append(selectedInfo);
  }else info.append(el('p','','Chưa có phân loại đang bán.'));
  columns.append(image,info);
  const general=card();
  general.append(el('h2','','Thông tin chung'),el('p','','Cửa hàng: '+model.shop+' • Danh mục: '+model.category_name));
  const review=card();
  review.append(el('h2','','Xét duyệt sản phẩm'),el('p','','Trạng thái: '+productLabels[product.status]));
  const actions=sellerActions(back);
  if(product.status==='PENDING'){
    actions.prepend(button('Duyệt sản phẩm',async()=>{
      await api('shop/products/'+id,'POST',{action:'approve'});
      await render();
      tell('Đã duyệt sản phẩm.');
    },primary),link('Từ chối',productUrl({...selector,view:'reject'})));
  }
  if(product.status==='APPROVED')actions.append(productVisibilityButton(page,product));
  if(product.status==='HIDDEN')actions.append(button('Hiển thị lại',async()=>{
    await api(path+'/visibility','PUT',{action:'restore'});
    await render();
    tell('Sản phẩm đã hiển thị trở lại.');
  }));
  review.append(actions);
  page.append(columns,general,review);
}
