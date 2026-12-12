async function adminOrderPage(page,data,query){
  const [lines,claims]=await Promise.all([api('shop/orders'),api('shop/claims')]);
  const orders=groupSellerOrders(lines),id=query.get('order');
  const home=link('Về danh sách đơn',sellerOrders);
  const orderUrl=(order,view)=>sellerOrders+'?'+new URLSearchParams({order,...(view?{view}:{})});
  if(!id){
    const store=data.shops.find(s=>String(s.store_id)===query.get('store'));
    if(query.has('store')&&(!store||data.shops.filter(s=>s.name===store.name).length>1)){
      managementHeading(page,'Chưa thể lọc đơn theo cửa hàng');
      page.append(home);
      return;
    }
    managementHeading(page,store?'Đơn hàng của '+store.name:'Đơn hàng toàn sàn');
    const cases=new Set(claims.map(c=>String(c.order_id)));
    const refunds=new Set(claims.filter(c=>c.status==='APPROVED').map(c=>String(c.order_id)));
    const rows=[...orders.values()].filter(o=>!store||(o.store_id!=null?String(o.store_id)===String(store.store_id):o.shop===store.name))
      .map(o=>({...o,code:'UG'+o.order_id,caseState:cases.has(String(o.order_id))?'Có khiếu nại':'—',
        refunded:refunds.has(String(o.order_id))?'Đã hoàn':'—',
        searchItems:o.items.map(i=>i.name+' '+i.variant).join(' ')}));
    page.append(managementTable(rows,[
      ['Đơn',o=>o.code],['Shop',o=>o.shop],['Khách trả',o=>currency(o.total)],['Trạng thái',o=>o.stage],
      ['Thao tác',o=>link('Chi tiết',orderUrl(o.order_id),'design-action seller-table-action')]
    ],[['shop','Shop'],['stage','Trạng thái'],['caseState','Vụ việc'],['refunded','Hoàn tiền']],null,true,{
      placeholder:'Mã đơn, tên khách, shop, phân loại',dateKey:'created_at',datePosition:2,
      sorts:[['new','Ngày đặt giảm → Mã đơn tăng'],['old','Ngày đặt tăng → Mã đơn tăng']],
      sort:(a,b,key)=>(key==='old'?1:-1)*(new Date(a.created_at)-new Date(b.created_at))||a.order_id-b.order_id
    }));
    if(store)page.append(sellerActions(link('Về hồ sơ cửa hàng','#quan-ly/chi-tiet-cua-hang?id='+store.store_id),home));
    return;
  }
  const order=orders.get(id);
  if(!order){page.append(title('Không tìm thấy đơn'),home);return;}
  const back=link('Về chi tiết đơn',orderUrl(id),primary), code='UG'+id;
  const path='shop/orders/'+id;
  const view=query.get('view');
  if(view==='cancelled'&&order.status==='CANCELLED'){
    sellerResult(page,'Đã hủy đơn ngoại lệ',code+' • Đơn đã hủy. Có thể đối chiếu khoản hoàn trong sổ giao dịch.',
      link('Theo dõi hoàn tiền',adminWallet+'?ledger=1&q='+encodeURIComponent(code),primary),home);
    return;
  }
  if(view==='verified'&&order.status==='DELIVERED'){
    sellerResult(page,'Đã xác minh nhận thực tế',code+' • DELIVERED. Số tiền còn lại của đơn đã được chuyển sang ví khả dụng của Seller.',back);
    return;
  }
  if(view==='cancel'&&order.status!=='CANCELLED'){
    const refunds=claims.filter(c=>String(c.order_id)===id&&c.status==='APPROVED')
      .reduce((total,c)=>total+Number(c.refunded||0),0);
    managementHeading(page,'Hủy đơn ngoại lệ',code+' • Thanh toán theo shop');
    const explanation=card();
    explanation.append(el('h2','','Kết quả dự kiến'),el('p','','Hoàn phần còn lại '+currency(Math.max(0,order.total-refunds))+
      ' về ví gốc. Hàng đã giao chỉ nhập lại kho sau khi shop kiểm tra hàng hoàn.'));
    const form=managementForm([field('reason','Lý do')],'Xác nhận hủy',async values=>{
      const reason=values.reason.trim();
      if(!reason)throw Error('Nhập lý do hủy ngoại lệ.');
      await api(path,'POST',{action:'exception-cancel',reason});
      location.hash=orderUrl(id,'cancelled');
    },[link('Giữ đơn',orderUrl(id))]);
    form.querySelector('.seller-actions').before(explanation);
    form.querySelector('[type=submit]').className='design-action seller-danger';
    page.append(form);
    return;
  }
  managementHeading(page,'Chi tiết đơn và xác minh',code+' • '+order.shop+' • '+order.stage);
  page.append(managementAmounts('Phân bổ giao dịch',[
    ['Khách trả',currency(order.total)],['Tiền hàng',currency(order.subtotal)],
    ['Phí giao',currency(order.shipping_fee||0)],['Giảm giá',currency(order.discount||0)]
  ],'Giá trị được ghi nhận khi đặt hàng.'));
  if(order.status==='SHIPPING'){
    const verify=card();
    verify.append(el('h2','','Xác minh nhận hàng'),
      el('p','','Chỉ xác minh sau khi đã đối chiếu việc người mua thực tế nhận hàng.'),
      button('Xác minh đã nhận',()=>confirmRemoval(page,{
        title:'Xác minh đã nhận đơn '+code+'?',detail:order.shop+' • '+currency(order.total),
        confirmLabel:'Xác minh đã nhận',cancelLabel:'Quay lại',
        remove:async()=>{
          await api(path,'POST',{action:'verify-receipt'});
          location.hash=orderUrl(id,'verified');
        }
      }),primary));
    page.append(verify);
  }
  if(order.status!=='CANCELLED'){
    const cancel=card();
    cancel.append(el('h2','','Hủy ngoại lệ'),el('p','','Hoàn phần tiền còn lại về ví gốc.'),
      link('Xem trước hủy đơn',orderUrl(id,'cancel'),'design-action seller-danger'));
    page.append(cancel);
  }
  if(order.status==='PENDING'&&order.cancel_reason){
    const requested=card();
    requested.append(el('h2','','Yêu cầu hủy của khách'),el('p','',order.cancel_reason));
    for(const [action,label] of [['approve','Duyệt hủy đơn'],['decline','Từ chối hủy đơn']]){
      requested.append(button(label,()=>confirmRemoval(page,{title:label+'?',detail:code,
        confirmLabel:label,cancelLabel:'Quay lại',remove:async()=>{await api(path,'POST',{action});await render();}})));
    }
    page.append(requested);
  }
  page.append(sellerActions(home));
}
