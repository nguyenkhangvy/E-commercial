function sellerHeading(page, heading, subheading) {
  page.append(title(heading), el('p','store-catalog-note seller-subheading',subheading));
}

function sellerActions(...controls) {
  const actions=el('div','store-actions seller-actions');
  actions.append(...controls);
  return actions;
}

function sellerFields(form, fields) {
  const grid=el('div','registration-grid');
  grid.append(...fields);
  form.prepend(grid);
  return form;
}

function readOnlyField(name,label,value) {
  const wrapper=field(name,label,'text',value||'');
  const input=wrapper.querySelector('input');
  input.readOnly=true;
  input.required=false;
  return wrapper;
}

function sellerResult(page,heading,message,...controls) {
  sellerHeading(page,heading,'UniGear • DEMO_VND');
  page.append(el('p','receipt-notice',message),sellerActions(...controls));
}

function groupSellerOrders(lines) {
  const orders=new Map();
  for(const line of lines){
    const order=orders.get(String(line.order_id))||{...line,items:[],subtotal:0};
    order.items.push(line);
    order.subtotal+=lineTotal(line);
    order.total=order.subtotal+Number(order.shipping_fee||0)-Number(order.discount||0);
    order.stage=order.phase||order.status;
    orders.set(String(line.order_id),order);
  }
  return orders;
}

function sellerOrderUrl(id,view='') {
  return sellerOrders+'?'+new URLSearchParams({order:id,...(view?{view}:{})});
}

async function sellerOrderPage(page,query) {
  const orders=groupSellerOrders(await api('shop/orders'));
  const orderId=query.get('order');
  if(!orderId){
    const claims=await api('shop/claims');
    const claimOrders=new Set(claims.map(claim=>String(claim.order_id)));
    sellerHeading(page,'Đơn hàng của shop','Thanh toán theo shop: tiền hàng và phí giao');
    const ordersList=[...orders.values()].map(order=>({...order,
      valueBand:order.total<200000?'Dưới 200.000đ':'Từ 200.000đ',
      hasClaim:claimOrders.has(String(order.order_id))?'Có khiếu nại':'Không có khiếu nại',
      searchItems:order.items.map(item=>item.name+' '+item.variant).join(' ')
    }));
    const list=managementTable(ordersList,[
      ['Mã đơn / khách',o=>'UG'+o.order_id+' • '+(o.recipient_name||'—')],
      ['Giá trị khách trả',o=>currency(o.total)],['Trạng thái',o=>o.stage],
      ['Thao tác',o=>link('Xử lý',sellerOrderUrl(o.order_id),'design-action seller-table-action')]
    ],[['stage','Trạng thái'],['valueBand','Giá trị'],['hasClaim','Vụ việc']],null,true,{
      placeholder:'Mã đơn, tên khách, phân loại', dateKey:'created_at',
      sorts:[['new','Ngày đặt giảm → Mã đơn giảm'],['old','Ngày đặt tăng → Mã đơn tăng']],
      sort:(a,b,key)=>(key==='old'?1:-1)*(new Date(a.created_at)-new Date(b.created_at)||a.order_id-b.order_id),
      defaults:{stage:query.get('tab')==='pending'?'PENDING':''}, datesFirst:true
    });
    page.append(list);
    return;
  }
  const order=orders.get(orderId);
  if(!order){
    page.append(title('Không tìm thấy đơn hàng'),link('Quay lại đơn hàng',sellerOrders));
    return;
  }
  const chat=link('Chat với khách','#quan-ly/tin-nhan?'+new URLSearchParams({recipient:order.recipient_name||''}));
  const back=link('Quay lại đơn hàng',sellerOrders,primary);
  const transition=async action=>{
    await api('shop/orders/'+orderId,'POST',{action});
    if(location.hash===sellerOrderUrl(orderId)) await render();
    else location.hash=sellerOrderUrl(orderId);
  };
  const stepButton=(label,action)=>button(label,()=>transition(action),primary);
  const code='UG'+orderId;
  if(query.get('view')==='history'){
    sellerHeading(page,'Lịch sử trạng thái',code+' • '+order.stage);
    const progress=card();
    const timeline=el('ol','order-progress');
    const stages=['PENDING','CONFIRMED','PROCESSING','SHIPPING','AWAITING_RECEIPT','DELIVERED'];
    for(const stage of order.stage==='CANCELLED'?['CANCELLED']:stages){
      const marker=el('li','',labels[stage]||stage);
      if(stage===order.stage)marker.setAttribute('aria-current','step');
      timeline.append(marker);
    }
    progress.append(el('h2','','Tiến trình'),timeline);
    page.append(progress,link('Chi tiết đơn',sellerOrderUrl(orderId,'detail')));
    return;
  }
  if(query.get('view')==='customer'&&order.stage==='AWAITING_RECEIPT'){
    sellerHeading(page,'Đơn đang giao',code+' • '+order.shop+' • '+order.status);
    const detail=card();
    detail.append(el('h2','','Tiến trình giao hàng'),el('p','','Shop đã báo giao. Khách xác nhận sau khi thực tế nhận hàng.'));
    const parcel=card();
    parcel.append(el('h2','','Kiện hàng'),...order.items.map(item=>el('p','',item.name+' • '+item.variant+' × '+item.quantity)),
      el('p','','Tổng đã trả '+currency(order.total)+' • Phí giao '+currency(order.shipping_fee)));
    page.append(detail,parcel,link('Về xử lý đơn',sellerOrderUrl(orderId)));
    return;
  }
  if(!query.has('view')){
    if(order.stage==='CONFIRMED'){
      sellerHeading(page,'Đơn đã được xác nhận',code+' • CONFIRMED');
      page.append(el('p','rating-notice','Chuyển sang chuẩn bị khi shop bắt đầu xử lý.'),
        sellerActions(stepButton('Bắt đầu chuẩn bị','prepare'),link('Chi tiết đơn',sellerOrderUrl(orderId,'detail'))));
      return;
    }
    if(order.stage==='PROCESSING'){
      sellerHeading(page,'Đang chuẩn bị đơn',code+' • PROCESSING');
      const packing=card(), fields=[
        readOnlyField('packing','Thông tin đóng gói',order.items.map(item=>item.quantity+' × '+item.name+' • '+item.variant).join(', ')),
        readOnlyField('order','Mã đơn',code)
      ];
      packing.append(el('h2','','Thông tin'),sellerFields(el('div','live-form'),fields));
      page.append(packing,sellerActions(stepButton('Bàn giao vận chuyển','ship'),chat));
      return;
    }
    if(order.stage==='SHIPPING'){
      sellerHeading(page,'Đơn đang giao',code+' • SHIPPING');
      page.append(el('p','rating-notice','Sau khi shop báo giao, khách xác nhận đã nhận hàng hoặc quản trị viên xác minh.'),
        sellerActions(stepButton('Báo đã giao cho khách','handover'),chat));
      return;
    }
    if(order.stage==='AWAITING_RECEIPT'){
      sellerHeading(page,'Chờ xác nhận nhận hàng',code+' • SHIPPING • Seller đã báo giao');
      const progress=card();
      progress.append(el('h2','','Tiến trình'),el('p','','Khách chưa xác nhận nhận hàng. Quản trị viên có thể xác minh khi cần.'));
      page.append(progress,sellerActions(back,link('Xem góc nhìn Customer',sellerOrderUrl(orderId,'customer'))));
      return;
    }
  }
  sellerHeading(page,'Xử lý đơn '+code,[order.shop,order.stage].join(' • '));
  if(order.status==='PENDING')page.append(el('p','rating-notice',order.cancel_reason?'Đơn đang chờ xử lý yêu cầu hủy.':'PENDING • Đang chờ shop xác nhận.'));
  page.append(managementTable(order.items,[
    ['Sản phẩm tại thời điểm mua',i=>i.name+' • '+i.variant],['Số lượng',i=>i.quantity],
    ['Giá gốc',i=>currency(i.price)],['Tổng dòng',i=>currency(lineTotal(i))]
  ],[],null,false));
  page.append(managementAmounts('Thanh toán và quyền lợi Shop',[
    ['Khách đã trả',currency(order.total)],
    ['Phí giao',currency(order.shipping_fee||0)],
    ['Giảm giá',currency(order.discount||0)]
  ],[order.recipient_name,order.phone,order.address].filter(Boolean).join(' • ')));
  for(const item of order.items.filter(i=>i.return_item)){
    if(item.restocked_quantity!=null){
      page.append(el('p','','Đã kiểm tra hàng hoàn • Nhập lại kho '+item.restocked_quantity));
      continue;
    }
    const quantity=field('quantity','Số lượng có thể bán lại sau khi nhận hàng hoàn','number');
    Object.assign(quantity.querySelector('input'),{min:0,max:item.quantity,step:1});
    page.append(submitForm([quantity],'Xác nhận đã kiểm tra hàng hoàn',async data=>{
      if(!confirm('Xác nhận shop đã nhận hàng và nhập lại kho '+data.quantity+' sản phẩm?'))return;
      await api('shop/returns/'+item.order_item_id+'/inspection','POST',{quantity:Number(data.quantity)});
      await render();
    }));
  }
  const actions=sellerActions(chat,link('Xem lịch sử trạng thái',sellerOrderUrl(orderId,'history')),back);
  if(order.status==='PENDING'&&!order.cancel_reason)actions.prepend(stepButton('Xác nhận đơn','confirm'));
  else if(query.has('view'))actions.prepend(link('Tiếp tục xử lý',sellerOrderUrl(orderId),primary));
  page.append(actions);
}

async function sellerWalletPage(page) {
  const [wallet,lines,claims]=await Promise.all([api('shop/wallet'),api('shop/orders'),api('shop/claims')]);
  const orders=groupSellerOrders(lines);
  const refunds=new Map();
  for(const claim of claims){
    if(claim.status==='APPROVED'){
      const id=String(claim.order_id);
      refunds.set(id,(refunds.get(id)||0)+Number(claim.refunded||0));
    }
  }
  const openOrders=[...orders.values()].filter(o=>!['DELIVERED','CANCELLED'].includes(o.status));
  const held=openOrders.reduce((sum,o)=>sum+Math.max(0,o.total-(refunds.get(String(o.order_id))||0)),0);
  const metrics=el('div','workspace-metrics seller-wallet-metrics');
  sellerHeading(page,'Ví và giao dịch Shop','SELLER • DEMO_VND');
  for(const [label,value,detail] of [
    ['Khả dụng',wallet.balance,'Tiền demo đã mở'],['Đang chờ',held,'Theo đơn chưa xác nhận nhận']
  ]){
    const tile=card();
    tile.append(el('small','',label),el('strong','',currency(value)),el('small','seller-metric-note',detail));
    metrics.append(tile);
  }
  page.append(metrics,managementTable([
    ...openOrders.map(order=>({order_id:order.order_id,type:'PENDING',pending:Math.max(0,order.total-(refunds.get(String(order.order_id))||0)),amount:0})),
    ...wallet.entries
  ],[
    ['Giao dịch / tham chiếu',e=>[labels[e.type]||e.type,e.order_id?'UG'+e.order_id:date(e.created_at)].join(' • ')],
    ['Khả dụng',e=>currency(e.amount)],['Đang chờ',e=>e.pending==null?'—':currency(e.pending)],
    ['Trạng thái',e=>e.type==='PENDING'?'Đang chờ':e.type==='INCOME'?'Đã mở':'Đã ghi']
  ],[],null,false));
  const explanation=card();
  explanation.append(el('h2','','Khi nào tiền được mở?'),
    el('p','','Tiền chuyển sang Khả dụng khi khách xác nhận nhận hàng hoặc quản trị viên xác minh giao nhận.'));
  page.append(explanation);
}
