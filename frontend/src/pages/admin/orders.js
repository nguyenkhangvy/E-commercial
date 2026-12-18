// Admin follows every order of the marketplace (read only: the shop confirms and ships, the customer confirms receipt)
async function adminOrderPage(page,data,query){
  const [lines,claims]=await Promise.all([api('shop/orders'),api('shop/claims')]);
  const orders=groupSellerOrders(lines),id=query.get('order'),home=link('Về danh sách đơn',sellerOrders);
  if(!id){
    const store=data.shops.find(s=>String(s.store_id)===query.get('store'));
    managementHeading(page,store?'Đơn hàng của '+store.name:'Đơn hàng toàn sàn');
    const cases=new Set(claims.map(c=>c.order_id));
    const rows=[...orders.values()].filter(o=>!store||o.store_id===store.store_id)
      .map(o=>({...o,code:'UG'+o.order_id,caseState:cases.has(o.order_id)?'Có khiếu nại':'Không có',
        searchItems:o.items.map(i=>i.name+' '+i.variant).join(' ')}));
    page.append(managementTable(rows,[
      ['Đơn',o=>o.code],['Shop',o=>o.shop],['Khách trả',o=>currency(o.total)],['Trạng thái',o=>labels[o.status]],
      ['Khiếu nại',o=>o.caseState],['Thao tác',o=>link('Chi tiết',sellerOrderUrl(o.order_id),'design-action seller-table-action')]
    ],[['shop','Shop'],['status','Trạng thái'],['caseState','Khiếu nại']],null,true,{
      placeholder:'Mã đơn, tên khách, shop, phân loại',dateKey:'created_at',datePosition:2,
      sorts:[['new','Ngày đặt giảm → Mã đơn tăng'],['old','Ngày đặt tăng → Mã đơn tăng']],
      sort:(a,b,key)=>(key==='old'?1:-1)*(new Date(a.created_at)-new Date(b.created_at))||a.order_id-b.order_id
    }));
    if(store)page.append(sellerActions(link('Về hồ sơ cửa hàng','#quan-ly/chi-tiet-cua-hang?id='+store.store_id),home));
    return;
  }
  const order=orders.get(id);
  if(!order){page.append(title('Không tìm thấy đơn'),home);return;}
  const claim=claims.find(c=>c.order_id===order.order_id);
  managementHeading(page,'Chi tiết đơn UG'+id,[order.shop,labels[order.status],date(order.created_at)].join(' • '));
  if(order.status==='CANCELLED')page.append(el('p','rating-notice','Đơn đã hủy, khách đã được hoàn tiền.'
    +(order.cancel_reason?' Lý do: '+apiMessage(order.cancel_reason):'')));
  else{
    const progress=card();
    progress.append(el('h2','','Tiến trình'),orderProgress(order.status));
    page.append(progress);
  }
  page.append(orderItemsTable(order),managementAmounts('Thanh toán và giao hàng',[
    ['Tiền hàng',currency(order.subtotal)],['Phí giao',currency(order.shipping_fee)],['Khách đã trả',currency(order.total)]
  ],[order.recipient_name,order.phone,order.address].filter(Boolean).join(' • ')),
  sellerActions(...(claim?[link('Xem khiếu nại '+claimCode(claim.complaint_id),adminClaims+'?claim='+claim.complaint_id,primary)]:[]),home));
}
