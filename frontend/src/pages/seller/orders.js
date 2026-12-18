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
    sellerHeading(page,'Đơn hàng của shop','Thanh toán theo shop: tiền hàng và phí giao');
    const ordersList=[...orders.values()].map(order=>({...order,code:'UG'+order.order_id,
      valueBand:order.total<200000?'Dưới 200.000đ':'Từ 200.000đ',
      searchItems:order.items.map(item=>item.name+' '+item.variant).join(' ')
    }));
    page.append(managementTable(ordersList,[
      ['Mã đơn / khách',o=>o.code+' • '+(o.recipient_name||'—')],
      ['Giá trị khách trả',o=>currency(o.total)],['Trạng thái',o=>labels[o.status]],
      ['Thao tác',o=>link('Xử lý',sellerOrderUrl(o.order_id),'design-action seller-table-action')]
    ],[['status','Trạng thái'],['valueBand','Giá trị']],null,true,{
      placeholder:'Mã đơn, tên khách, phân loại', dateKey:'created_at',
      sorts:[['new','Ngày đặt giảm → Mã đơn giảm'],['old','Ngày đặt tăng → Mã đơn tăng']],
      sort:(a,b,key)=>(key==='old'?1:-1)*(new Date(a.created_at)-new Date(b.created_at)||a.order_id-b.order_id),
      defaults:{status:query.get('tab')==='pending'?'PENDING':''}, datesFirst:true
    }));
    return;
  }
  const order=orders.get(orderId), list=link('Danh sách đơn hàng',sellerOrders);
  if(!order){
    page.append(title('Không tìm thấy đơn hàng'),list);
    return;
  }
  const code='UG'+orderId, path='shop/orders/'+orderId, canCancel=['PENDING','CONFIRMED'].includes(order.status);
  if(query.get('view')==='cancel'&&canCancel){
    sellerHeading(page,'Hủy đơn '+code,'Khách được hoàn toàn bộ tiền về ví, hàng trở lại kho');
    page.append(managementForm([textField('reason','Lý do hủy (khách sẽ đọc được)',500)],'Xác nhận hủy đơn',async input=>{
      await api(path,'POST',{action:'cancel',reason:input.reason.trim()});
      location.hash=sellerOrderUrl(orderId);
      tell('Đã hủy đơn và hoàn tiền cho khách.');
    },[link('Giữ đơn',sellerOrderUrl(orderId))]));
    return;
  }
  // PENDING -> CONFIRMED -> SHIPPING by the shop; DELIVERED by the customer, then the shop gets the money
  const note={PENDING:'Đơn mới. Xác nhận trong 48 giờ, nếu không hệ thống tự hủy và hoàn tiền cho khách.',
    CONFIRMED:'Đã xác nhận. Chuẩn bị hàng rồi giao cho đơn vị vận chuyển.',
    SHIPPING:'Đang giao. Khi khách xác nhận đã nhận hàng, tiền của đơn vào ví của shop.',
    DELIVERED:'Khách đã nhận hàng. Tiền của đơn đã vào ví của shop.',
    CANCELLED:'Đơn đã hủy, khách đã được hoàn tiền.'+(order.cancel_reason?' Lý do: '+apiMessage(order.cancel_reason):'')}[order.status];
  const next={PENDING:['Xác nhận đơn','confirm'],CONFIRMED:['Giao cho vận chuyển','ship']}[order.status];
  sellerHeading(page,'Xử lý đơn '+code,[order.shop,labels[order.status],date(order.created_at)].join(' • '));
  page.append(el('p','rating-notice',note));
  if(order.status!=='CANCELLED'){
    const progress=card();
    progress.append(el('h2','','Tiến trình'),orderProgress(order.status));
    page.append(progress);
  }
  page.append(orderItemsTable(order),managementAmounts('Thanh toán và giao hàng',[
    ['Tiền hàng',currency(order.subtotal)],['Phí giao',currency(order.shipping_fee)],['Khách đã trả',currency(order.total)]
  ],[order.recipient_name,order.phone,order.address].filter(Boolean).join(' • ')));
  const actions=sellerActions();
  if(next)actions.append(button(next[0],async()=>{
    await api(path,'POST',{action:next[1]});
    await render();
    tell(next[1]==='confirm'?'Đã xác nhận đơn.':'Đã giao cho vận chuyển.');
  },primary));
  if(canCancel)actions.append(link('Hủy đơn',sellerOrderUrl(orderId,'cancel'),'design-action seller-danger'));
  actions.append(link('Chat với khách','#quan-ly/tin-nhan?'+new URLSearchParams({recipient:order.recipient_name||''})),list);
  page.append(actions);
}

// The bought lines of one order (seller and admin pages)
function orderItemsTable(order) {
  return managementTable(order.items,[
    ['Sản phẩm tại thời điểm mua',i=>i.name+' • '+i.variant],['Số lượng',i=>i.quantity],
    ['Đơn giá',i=>currency(i.price)],['Tổng dòng',i=>currency(lineTotal(i))]
  ],[],null,false);
}

async function sellerWalletPage(page) {
  const [wallet,lines]=await Promise.all([api('shop/wallet'),api('shop/orders')]);
  const openOrders=[...groupSellerOrders(lines).values()].filter(o=>!['DELIVERED','CANCELLED'].includes(o.status));
  const held=openOrders.reduce((sum,o)=>sum+o.total,0);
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
    ...openOrders.map(order=>({order_id:order.order_id,type:'PENDING',pending:order.total,amount:0})),
    ...wallet.entries
  ],[
    ['Giao dịch / tham chiếu',e=>[e.type==='PENDING'?'Đơn chưa hoàn tất':labels[e.type]||e.type,e.order_id?'UG'+e.order_id:date(e.created_at)].join(' • ')],
    ['Khả dụng',e=>currency(e.amount)],['Đang chờ',e=>e.pending==null?'—':currency(e.pending)],
    ['Trạng thái',e=>e.type==='PENDING'?'Đang chờ':e.type==='INCOME'?'Đã mở':'Đã ghi']
  ],[],null,false));
  const explanation=card();
  explanation.append(el('h2','','Khi nào tiền được mở?'),
    el('p','','Tiền chuyển sang Khả dụng khi khách xác nhận đã nhận hàng.'));
  page.append(explanation);
}
