const adminAccounts='#quan-ly/tai-khoan';
const adminShops='#quan-ly/cua-hang';
const adminWallet='#quan-ly/vi';
const adminClaims='#quan-ly/khieu-nai';
const accountCode=id=>'ACC-'+String(id).padStart(4,'0');
const claimCode=id=>'CP-'+String(id).padStart(4,'0');
let walletReceipt;

function managementHeading(page,heading,description='UniGear • DEMO_VND') {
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
  queue.append(sellerActions(link('Đơn hàng','#quan-ly/don-hang',primary),link('Ví demo','#quan-ly/vi')),
    managementTable(rows,[
      ['Công việc',item=>item.name],['Trạng thái',item=>item.status],
      ['Thao tác',item=>link('Xử lý',item.url,'design-action seller-table-action')]
    ],[],null,false));
  return queue;
}

function adminShopDetail(page,data,query){
  const shop=data.shops.find(item=>String(item.store_id)===query.get('id'));
  const queue=link('Về hàng đợi shop',adminShops+'?status=pending',primary);
  if(!shop){page.append(title('Không tìm thấy hồ sơ'),queue);return;}
  const id=shop.store_id, url='#quan-ly/chi-tiet-cua-hang?id='+id, code='SHOP-'+String(id).padStart(4,'0');
  const accepted=shop.status==='ACTIVE',rejected=shop.status==='SUSPENDED'&&!shop.restriction;
  if(query.get('result')==='approved'&&accepted){
    sellerResult(page,'Đã duyệt Shop',shop.name+' được phép bán. Kết quả duyệt được đưa vào hàng đợi email.',
      queue,link('Xem email kết quả','#quan-ly/email?store='+id));
    return;
  }
  if(query.get('result')==='rejected'&&rejected){
    managementHeading(page,'Đã từ chối hồ sơ');
    page.append(el('p','rating-notice','Đã lưu lý do yêu cầu bổ sung. Seller có thể cập nhật và gửi lại hồ sơ.'),
      sellerActions(queue,link('Xem góc nhìn Seller',url+'&view=seller')));
    return;
  }
  const owner=data.accounts.find(a=>String(a.user_id)===String(shop.owner_id));
  if(query.get('view')==='seller'&&rejected){
    managementHeading(page,'Hồ sơ cần bổ sung',code+' • REJECTED');
    const info=card();
    info.append(el('h2','',shop.name),el('p','',shop.store_address));
    page.append(el('p','rating-notice','Lý do của Admin: '+(shop.review_reason||'Vui lòng kiểm tra lại thông tin.')),
      info,sellerActions(link('Về hồ sơ',url+'&result=rejected')));
    return;
  }
  const pending=shop.status==='PENDING';
  const frozen=shop.restriction==='freeze';
  const approval=accepted?'Đã duyệt':rejected?'Từ chối':shopStatus(shop);
  managementHeading(page,frozen?'Cửa hàng đã tạm khóa':(pending?'Hồ sơ mở shop ':'Chi tiết cửa hàng ')+shop.name,
    code+' • '+(pending?'Chờ duyệt':frozen?approval+' • Tạm khóa bán mới':accepted&&!shop.restriction?approval+' • Đang hoạt động':approval));
  page.append(el('p','rating-notice',pending?'Duyệt shop kích hoạt quyền bán của Seller. Kết quả xét duyệt được lưu trong nhật ký.':
    'Thông tin cửa hàng và trạng thái hoạt động. Các thay đổi của quản trị được lưu trong nhật ký.'));
  const fields=[
    readOnlyField('shop','Tên shop',shop.name),readOnlyField('owner','Chủ shop',owner?.full_name),
    readOnlyField('email','Email',owner?.email),readOnlyField('phone','Điện thoại',shop.phone),
    readOnlyField('address','Địa chỉ',shop.store_address),readOnlyField('description','Mô tả',shop.description),
    readOnlyField('status','Kết quả xét duyệt',frozen?approval+' • Tạm khóa bán mới':approval),
    pending?field('reason','Lý do yêu cầu bổ sung'):readOnlyField('reason','Lý do xét duyệt',shop.review_reason)
  ];
  const base='shop/stores/'+id;
  if(pending){
    fields.at(-1).querySelector('input').maxLength=500;
    const approve=button('Duyệt shop',async()=>{
      await api(base,'POST',{action:'approve'});
      location.hash=url+'&result=approved';
    },primary);
    const form=managementForm(fields,'Từ chối, yêu cầu bổ sung',async input=>{
      const reason=input.reason.trim();
      if(!reason)throw Error('Nhập nội dung Seller cần bổ sung.');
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
  const locationFields=el('div','registration-grid live-form');
  locationFields.append(readOnlyField('province','Tỉnh/thành',shop.province),readOnlyField('category','Ngành hàng',shop.category));
  page.append(info,locationFields,sellerActions(link('Về danh sách',adminShops),link('Xem đơn cửa hàng',sellerOrders+'?store='+id)));
  if(accepted&&shop.restriction!=='close')page.append(sellerActions(shopAvailabilityButton(page,shop,frozen?'open':'freeze')));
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
  if(section==='danh-muc'){await categorySettings(page,query);return;}
  if(section==='ho-so-ca-nhan'){await adminProfilePage(page);return;}
  if(section==='email'){
    const shop=data.shops.find(s=>String(s.store_id)===query.get('store'));
    await mailPreviews(page,shop);
    page.append(sellerActions(link('Về hồ sơ',shop?'#quan-ly/chi-tiet-cua-hang?id='+shop.store_id+'&result=approved':adminShops)));
    return;
  }
  if(section==='nhat-ky'){
    managementHeading(page,'Audit log');
    page.append(el('p','rating-notice','Nhật ký thao tác chỉ đọc.'),
      managementTable(await api('shop/admin/audit'),[
        ['Thời điểm / actor',a=>date(a.created_at)+' • '+a.full_name],
        ['Hành động',a=>a.action],['Đối tượng',a=>a.reference_id]
      ],[['full_name','Actor'],['action','Hành động']],null,true,
      {dateKey:'created_at',datePosition:2,placeholder:'Actor, hành động, mã tham chiếu'}));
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
  range.append(el('h2','','Thông tin'),grid,status);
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
      paid+=order.total;
      if(order.status==='CANCELLED')cancelled+=order.total;
      const key=new Date(order.created_at).toLocaleDateString('vi-VN');
      totals.set(key,(totals.get(key)||0)+order.total);
    }
    const period=[from.value,to.value].filter(Boolean).map(day=>new Date(day+'T00:00:00').toLocaleDateString('vi-VN')).join(' – ');
    description.textContent=(period?'Khoảng ngày '+period+' • ':'')+'DEMO_VND • Tiền demo';
    metrics.replaceChildren();
    for(const [label,value,note] of [
      ['Khách thanh toán',currency(paid),'Giá trị thu từ Customer'],
      ['Đơn đã hủy',currency(cancelled),'Giá trị các đơn đã hủy'],
      ['Cửa hàng hoạt động',data.shops.filter(s=>s.status==='ACTIVE').length,'Cửa hàng đang bán'],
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
  tasks.append(el('h2','','Hàng đợi cần xử lý'),
    el('p','',pending+' cửa hàng chờ duyệt • '+products+' sản phẩm chờ duyệt • '+complaints+' khiếu nại cần xử lý'),
    sellerActions(link('Duyệt shop ('+pending+')',adminShops+'?status=pending',primary),link('Hoàn tiền',adminClaims+'?status=pending')));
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
