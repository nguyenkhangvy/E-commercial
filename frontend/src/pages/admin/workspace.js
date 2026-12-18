const adminAccounts='#quan-ly/tai-khoan';
const adminShops='#quan-ly/cua-hang';
const adminWallet='#quan-ly/vi';
const adminClaims='#quan-ly/khieu-nai';
const accountCode=id=>'ACC-'+String(id).padStart(4,'0');
const claimCode=id=>'CP-'+String(id).padStart(4,'0');
let walletReceipt;

function managementHeading(page,heading,description='') {
  sellerHeading(page,heading,description);
}

function managementForm(fields,label,save,controls=[]){
  const info=card(), grid=el('div','registration-grid');
  grid.append(...fields);
  info.append(el('h2','','Thông tin'),grid);
  const form=submitForm([],label,save);
  const submit=form.querySelector('button[type=submit]');
  form.prepend(info);
  form.append(sellerActions(submit,...controls));
  form.classList.add('management-editor');
  return form;
}

function managementAmounts(heading,values,description){
  const panel=card();
  panel.append(el('h2','',heading));
  if(description)panel.append(el('p','',description));
  const list=el('dl','management-amounts');
  for(const [label,value] of values)list.append(el('dt','',label),el('dd','',value));
  panel.append(list);
  return panel;
}

function tabletWorkQueue(rows){
  const queue=el('section','tablet-workspace-queue');
  queue.setAttribute('aria-label','Công việc cần xử lý');
  queue.append(sellerActions(link('Đơn hàng','#quan-ly/don-hang',primary),link('Ví','#quan-ly/vi')),
    managementTable(rows,[
      ['Công việc',item=>item.name],['Trạng thái',item=>item.status],
      ['Thao tác',item=>link('Xử lý',item.url,'design-action seller-table-action')]
    ],[],null,false));
  return queue;
}

function adminShopDetail(page,data,query){
  const shop=data.shops.find(item=>String(item.store_id)===query.get('id'));
  const queue=link('Về hồ sơ chờ duyệt',adminShops+'?status=pending',primary);
  if(!shop){page.append(title('Không tìm thấy hồ sơ'),queue);return;}
  const id=shop.store_id, url='#quan-ly/chi-tiet-cua-hang?id='+id, code='SHOP-'+String(id).padStart(4,'0');
  const accepted=shop.status==='ACTIVE',rejected=shop.status==='SUSPENDED';
  if(query.get('result')==='approved'&&accepted){
    sellerResult(page,'Đã duyệt cửa hàng',shop.name+' có thể bắt đầu bán hàng. Chủ shop sẽ nhận được email thông báo.',
      queue);
    return;
  }
  if(query.get('result')==='rejected'&&rejected){
    managementHeading(page,'Đã từ chối hồ sơ');
    page.append(el('p','rating-notice','Chủ shop sẽ nhận được lý do qua email và có thể gửi lại hồ sơ.'),
      sellerActions(queue,link('Xem hồ sơ cửa hàng',url)));
    return;
  }
  const owner=data.accounts.find(a=>a.user_id===shop.owner_id);
  const pending=shop.status==='PENDING';
  managementHeading(page,(pending?'Hồ sơ mở shop ':'Chi tiết cửa hàng ')+shop.name,code+' • '+shopStatus(shop));
  const fields=[
    readOnlyField('shop','Tên shop',shop.name),readOnlyField('owner','Chủ shop',owner?.full_name),
    readOnlyField('email','Email',owner?.email),readOnlyField('phone','Số điện thoại',shop.phone),
    readOnlyField('address','Địa chỉ',shop.store_address),readOnlyField('status','Trạng thái',shopStatus(shop)),
    ...(pending?[field('reason','Lý do (nếu từ chối)')]:rejected?[readOnlyField('reason','Lý do đã gửi cho shop',shop.review_reason)]:[])
  ];
  const base='shop/stores/'+id;
  if(query.get('view')==='lock'&&accepted){
    page.append(managementForm([fields[0],field('reason','Lý do (gửi cho chủ shop)')],'Tạm khóa',async input=>{
      await api(base,'POST',{action:'freeze',reason:input.reason.trim()});
      location.hash=url;
      tell('Đã tạm khóa cửa hàng.');
    },[link('Hủy',url)]));
    return;
  }
  if(pending){
    fields.at(-1).querySelector('input').maxLength=500;
    const approve=button('Duyệt shop',async()=>{
      await api(base,'POST',{action:'approve'});
      location.hash=url+'&result=approved';
    },primary);
    const form=managementForm(fields,'Từ chối',async input=>{
      const reason=input.reason.trim();
      if(!reason)throw Error('Vui lòng nhập lý do từ chối.');
      await api(base,'POST',{action:'reject',reason});
      location.hash=url+'&result=rejected';
    },[queue]);
    const actions=form.querySelector('.seller-actions');
    actions.prepend(approve);
    actions.querySelector('[type=submit]').className='design-action seller-danger';
    page.append(form);
    return;
  }
  const info=card(),grid=el('div','registration-grid live-form');
  grid.append(...fields);
  info.append(el('h2','','Thông tin'),grid);
  page.append(info,sellerActions(
    accepted?link('Tạm khóa cửa hàng',url+'&view=lock','design-action seller-danger')
      :button('Mở lại cửa hàng',async()=>{await api(base,'POST',{action:'open'});await render();tell('Cửa hàng đã hoạt động trở lại.');},primary),
    link('Xem đơn cửa hàng',sellerOrders+'?store='+id),link('Về danh sách',adminShops)));
}

// The API stores short codes in the activity log; the page shows them in words
const auditActions={PRODUCT_APPROVED:'Duyệt sản phẩm',PRODUCT_REJECTED:'Từ chối sản phẩm',PRODUCT_HIDDEN:'Ẩn sản phẩm',
  CATEGORY_CREATED:'Thêm danh mục',CATEGORY_UPDATED:'Sửa danh mục',CATEGORY_DELETED:'Xóa danh mục',
  STORE_ACTIVE:'Cho cửa hàng hoạt động',STORE_SUSPENDED:'Từ chối hoặc tạm khóa cửa hàng',
  USER_ACTIVE:'Mở khóa tài khoản',USER_DISABLED:'Khóa tài khoản',USER_ROLE_ADMIN:'Chuyển thành quản trị viên',
  USER_ROLE_CUSTOMER:'Chuyển thành người mua',WALLET_ADJUST:'Điều chỉnh ví'};
const auditTargets={PRODUCT:'Sản phẩm',CATEGORY:'Danh mục',STORE:'Cửa hàng',USER:'Tài khoản'};
function auditRow(entry){
  const [kind,number]=String(entry.reference_id||'').split('-');
  return {...entry,action:auditActions[entry.action]||entry.action,
    reference_id:auditTargets[kind]?auditTargets[kind]+' #'+number:entry.reference_id,
    detail:entry.action==='WALLET_ADJUST'?String(entry.detail).replace(/^-?\d+(\.\d+)?/,amount=>currency(Number(amount))):entry.detail};
}

async function adminWorkspace(page,data,section,query) {
  if(section==='tai-khoan'||section==='chi-tiet-tai-khoan'){adminAccountPage(page,data,query);return;}
  if(section==='tao-tai-khoan'){adminRegistration(page,query.get('role')==='seller',query.get('created'));return;}
  if(section==='san-pham'||section==='sua-san-pham'){await adminProductPage(page,data,query);return;}
  if(section==='diem-sao'){await sellerRatings(page,query.get('product'));return;}
  if(section==='don-hang'){await adminOrderPage(page,data,query);return;}
  if(section==='vi'){await adminWalletPage(page,data,query);return;}
  if(section==='khieu-nai'){await adminClaimsPage(page,query);return;}
  if(section==='hoi-thoai'){await claimThread(page,query.get('claim'));return;}
  if(section==='danh-muc'){await categorySettings(page,data,query);return;}
  if(section==='ho-so-ca-nhan'){await adminProfilePage(page);return;}
  if(section==='nhat-ky'){
    managementHeading(page,'Nhật ký hoạt động');
    page.append(managementTable((await api('shop/admin/audit')).map(auditRow),[
        ['Thời gian',a=>date(a.created_at)],['Người thực hiện',a=>a.full_name],
        ['Hành động',a=>a.action],['Đối tượng',a=>a.reference_id],['Chi tiết',a=>a.detail]
      ],[['full_name','Người thực hiện'],['action','Hành động']],null,true,
      {dateKey:'created_at',datePosition:2,placeholder:'Người thực hiện, hành động, đối tượng'}));
    return;
  }
  await adminOverview(page,data,query);
}

async function adminOverview(page,data,query){
  const [lines,claims]=await Promise.all([api('shop/orders'),api('shop/claims')]);
  const orders=[...groupSellerOrders(lines).values()];
  const pending=data.shops.filter(s=>s.status==='PENDING').length;
  const products=data.products.filter(p=>p.status==='PENDING').length;
  const complaints=claims.filter(c=>c.status==='PENDING').length;
  managementHeading(page,'Tổng quan sàn');
  const description=page.lastElementChild;
  const metrics=el('div','workspace-metrics'), chart=el('div','admin-overview-chart');
  const range=card();
  const dates=[field('from','Từ ngày','date',query.get('from')||''),field('to','Đến ngày','date',query.get('to')||'')];
  const [from,to]=dates.map(label=>label.querySelector('input'));
  const grid=el('div','registration-grid live-form'), status=el('p','rating-notice');
  status.setAttribute('role','status');
  grid.append(...dates);
  range.append(el('h2','','Khoảng thời gian'),grid,status);
  function draw(){
    if(from.value&&to.value&&from.value>to.value){
      status.textContent='Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.';
      status.hidden=false;
      return;
    }
    status.hidden=true;
    const totals=new Map();
    let paid=0,cancelled=0;
    for(const order of orders){
      const day=String(order.created_at||'').slice(0,10);
      if((from.value&&day<from.value)||(to.value&&day>to.value))continue;
      if(order.status==='CANCELLED'){cancelled+=order.total;continue;}      // refunded to the customer
      paid+=order.total;
      const key=new Date(order.created_at).toLocaleDateString('vi-VN');
      totals.set(key,(totals.get(key)||0)+order.total);
    }
    const period=[from.value,to.value].filter(Boolean).map(day=>new Date(day+'T00:00:00').toLocaleDateString('vi-VN')).join(' – ');
    description.textContent=period||'Toàn bộ thời gian';
    metrics.replaceChildren();
    for(const [label,value,note] of [
      ['Doanh số',currency(paid),'Không tính đơn đã hủy'],
      ['Đơn đã hủy',currency(cancelled),'Đã hoàn tiền cho khách'],
      ['Cửa hàng hoạt động',data.shops.filter(s=>s.status==='ACTIVE').length,'Đang bán trên sàn'],
      ['Chờ duyệt',pending+' cửa hàng','Hồ sơ cần xử lý']
    ]){
      const tile=card();
      tile.append(el('small','',label),el('strong','',String(value)),el('small','seller-metric-note',note));
      metrics.append(tile);
    }
    chart.replaceChildren(salesActivity(totals,currency,to.value?new Date(to.value+'T00:00:00'):undefined,true));
  }
  grid.addEventListener('change',()=>{
    draw();
    if(!status.hidden)return;
    const rangeQuery=new URLSearchParams();
    if(from.value)rangeQuery.set('from',from.value);
    if(to.value)rangeQuery.set('to',to.value);
    history.replaceState(history.state,'','#quan-ly'+(rangeQuery.size?'?'+rangeQuery:''));
  });
  draw();
  const tasks=card();
  tasks.append(el('h2','','Việc cần xử lý'),
    el('p','',pending+' cửa hàng chờ duyệt • '+products+' sản phẩm chờ duyệt • '+complaints+' khiếu nại cần xử lý'),
    sellerActions(link('Duyệt shop ('+pending+')',adminShops+'?status=pending',primary),link('Khiếu nại ('+complaints+')',adminClaims+'?status=pending')));
  page.append(metrics,range,tasks,chart);
  const tabletMetrics=el('div','workspace-metrics tablet-workspace-metric');
  metrics.classList.add('desktop-workspace-metric');
  for(const [label,value,note] of [
    ['Shop chờ duyệt',pending,'Cần xử lý'],['Khiếu nại chờ xử lý',complaints,'Cần xem xét']
  ]){
    const tile=card();
    tile.append(el('small','',label),el('strong','',String(value)),el('small','seller-metric-note',note));
    tabletMetrics.append(tile);
  }
  page.append(tabletMetrics,tabletWorkQueue(data.shops.filter(shop=>shop.status==='PENDING').map(shop=>({
    name:'SHOP-'+String(shop.store_id).padStart(4,'0')+' • '+shop.name,
    status:'Chờ duyệt',url:adminShops.replace('/cua-hang','/chi-tiet-cua-hang')+'?id='+shop.store_id+'&from=pending'
  }))));
  for(const panel of [range,tasks,chart])panel.classList.add('desktop-workspace-queue');
}
