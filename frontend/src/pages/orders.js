'use strict';

function orderRating(page,order,item,initialStars) {
  page.replaceChildren(title('Chấm sao sản phẩm'),
    el('p','store-catalog-note','UG'+order.order_id+' · '+item.name),
    el('p','rating-notice','Chọn từ 1 đến 5 sao cho sản phẩm bạn đã nhận. Mỗi dòng hàng được chấm một lần.'));
  const buttons=el('div','product-option-buttons rating-options');
  buttons.setAttribute('role','group');
  buttons.setAttribute('aria-label','Số sao');
  const result=el('p','store-catalog-note');
  result.setAttribute('aria-live','polite');
  const descriptions=['Rất chưa hài lòng','Chưa hài lòng','Bình thường','Hài lòng','Rất hài lòng'];
  let stars=/^[1-5]$/.test(initialStars)?Number(initialStars):5;
  function update(){
    result.textContent=stars+' / 5 · '+descriptions[stars-1];
    for(const [index,option] of Array.from(buttons.children).entries()){
      option.classList.toggle('rating-filled',index<stars);
      option.setAttribute('aria-pressed',String(index+1===stars));
    }
  }
  for(let value=1;value<=5;value++){
    const option=storeButton('★',()=>{stars=value;update();});
    option.setAttribute('aria-label',value+' sao');
    buttons.append(option);
  }
  update();
  const comment=field('comment','Nhận xét');
  comment.querySelector('input').required=false;
  const form=submitForm([comment],'Gửi đánh giá',async data=>{
    await api('shop/reviews/'+item.order_item_id,'POST',{stars,comment:data.comment});
    const result=card(), next=el('div','store-actions');
    result.append(el('h2','',account.name+' • Đã mua hàng'),
      el('p','store-catalog-note','Điểm sao của bạn đã được ghi nhận cho sản phẩm này.'));
    const products=await api('products').catch(()=>[]);
    const product=products.find(product=>product.productId===item.product_id)||
      products.find(product=>product.name===item.name&&product.thumbnailUrl===item.image);
    next.append(link(product?'Về chi tiết sản phẩm':'Tìm sản phẩm',
      product?'#p/'+product.productId:'#catalog?'+new URLSearchParams({q:item.name}),primary),
      link('Đơn đã nhận','#order/'+order.order_id));
    page.replaceChildren(title('Đã gửi điểm đánh giá'),
      el('p','store-catalog-note','UG'+order.order_id+' • '+item.name),result,next);
  });
  const panel=card(),actions=el('div','store-actions'),commentPanel=el('details');
  commentPanel.append(el('summary','','Thêm nhận xét'),comment);
  form.prepend(commentPanel);
  actions.append(form.querySelector('button[type=submit]'),link('Quay lại đơn','#order/'+order.order_id));
  form.append(actions);
  panel.append(el('h2','','Bạn đánh giá sản phẩm này thế nào?'),buttons,result);
  page.append(panel,form);
}

function orderClaim(page,order) {
  const id=order.order_id;
  page.replaceChildren(title('Gửi khiếu nại giao dịch'),
    el('p','store-catalog-note','UG'+id+' · '+order.shop),
    el('p','auth-role-notice','Quản trị viên sẽ xem xét yêu cầu. Số dư ví cập nhật sau khi yêu cầu hoàn tiền được duyệt.'));
  const orderField=field('order','Mã đơn','text','UG'+id);
  orderField.querySelector('input').readOnly=true;
  const amount=field('amount','Số tiền yêu cầu hoàn (đ)','number');
  amount.querySelector('input').min=1;
  const subject=field('subject','Chủ đề','text','Yêu cầu hoàn tiền');
  subject.querySelector('input').readOnly=true;
  const fields=[orderField,subject,field('reason','Mô tả'),amount];
  const form=submitForm(fields,'Gửi khiếu nại',async data=>{
    await api('shop/claims/'+id,'POST',{reason:data.reason,amount:data.amount});
    const claims=await api('shop/claims');
    const created=claims.find(claim=>String(claim.order_id)===String(id));
    location.hash='don-hang?tab=claims'+(created?'&claim='+created.complaint_id:'');
  });
  groupRegistrationFields(form,fields);
  form.append(link('Quay lại đơn','#order/'+id));
  const panel=el('section','registration-panel buyer-claim-form');
  panel.append(form);
  page.append(panel);
}
function buyerOrderItem(item){
  const entry=el('div','buyer-order-item'),description=el('div');
  description.append(el('strong','',item.name),el('small','',item.variant),
    el('small','','Số lượng: '+item.quantity));
  entry.append(picture(item.image),description,el('strong','',currency(item.price)));
  return entry;
}
function buyerClaims(page,claims,groups){
  if(!claims.length){page.append(el('p','','Chưa có khiếu nại.'));return;}
  for(const claim of claims){
    const items=groups.get(claim.order_id)||[];
    const box=el('section','live-card live-order buyer-order-card'),header=el('header');
    const status=el('strong','buyer-order-status',claim.status==='PENDING'?'Chờ Admin duyệt':labels[claim.status]||claim.status);
    status.dataset.status=claim.status;
    header.append(el('h2','',items[0]?.shop||'Đơn UG'+claim.order_id),
      el('small','','UG'+claim.order_id+' · '+claimCode(claim.complaint_id)),status);
    box.append(header,...items.map(buyerOrderItem));
    const footer=el('div','buyer-order-footer');
    footer.append(el('small','buyer-claim-amount',claim.requested==null?'':('Yêu cầu hoàn: '+currency(claim.requested))),
      link('Xem yêu cầu','#don-hang?tab=claims&claim='+claim.complaint_id,primary));
    box.append(footer);
    page.append(box);
  }
}
async function ordersPage(page,filter='all',onlyId,reviewId,view,claimId,store,initialStars) {
  const [data,claims]=await Promise.all([api('shop/orders'),api('shop/claims')]);
  const buyerDetail=role()==='customer'&&Boolean(onlyId);
  const buyerList=role()==='customer'&&!onlyId;
  const tabs=el('nav',buyerList?'live-tabs buyer-order-tabs':'live-tabs'), home=role()==='customer'?'#don-hang':'#quan-ly/don-hang';
  tabs.setAttribute('aria-label','Trạng thái đơn hàng');
  if(onlyId) page.append(link('Về danh sách đơn hàng',home));
  const heading=title(buyerDetail?'Chi tiết đơn UG'+onlyId:onlyId?'Chi tiết đơn hàng':role()==='admin'?'Đơn hàng toàn sàn':role()==='seller'?'Đơn hàng của shop':'Đơn hàng của tôi');
  const orderCount=el('small','store-catalog-note');
  if(buyerList){
    const orderHeading=el('header','buyer-order-heading');
    orderHeading.append(heading,orderCount);
    page.append(orderHeading);
  }else page.append(heading);
  const options=[['all','Tất cả'],['pending','Chờ xác nhận'],['shipping','Đang giao'],['received','Đã nhận'],['cancelled','Đã hủy'],['claims','Khiếu nại']];
  if(!onlyId) {for(const [id,label] of options){const a=link(label,home+'?tab='+id+(store?'&store='+store.store_id:''));if(id===filter)a.setAttribute('aria-current','page');tabs.append(a);}page.append(tabs);}
  const groups=new Map();
  for(const line of data){
    if(store&&(line.store_id==null?line.shop!==store.name:String(line.store_id)!==String(store.store_id)))continue;
    if(!groups.has(line.order_id))groups.set(line.order_id,[]);
    groups.get(line.order_id).push(line);
  }
  if(filter==='claims'){
    if(role()==='customer'){
      orderCount.textContent=claims.length?claims.length+(claims.every(item=>item.status==='PENDING')?' yêu cầu chờ Admin duyệt':' khiếu nại'):'';
      const claim=claims.find(item=>String(item.complaint_id)===claimId);
      if(claim)claimDetails(page,claim,groups.get(claim.order_id)?.[0]);
      else buyerClaims(page,claims,groups);
    }else claimList(page,store?claims.filter(claim=>groups.has(claim.order_id)):claims);
    return;
  }
  let count=0;
  for(const [id,items] of groups){
    const o=items[0],st=o.status,waiting=st==='PENDING'&&o.cancel_reason;
    if(onlyId?String(id)!==onlyId:!(filter==='all'?st!=='CANCELLED':filter==='pending'?st==='PENDING':filter==='shipping'?['SHIPPING','CONFIRMED'].includes(st):filter==='received'?st==='DELIVERED':filter==='cancelled'&&st==='CANCELLED'))continue;
    const reviewItem=role()==='customer'&&st==='DELIVERED'
      ? items.find(item=>String(item.order_item_id)===reviewId) : null;
    if(reviewItem){orderRating(page,o,reviewItem,initialStars);return;}
    const existingClaim=claims.find(claim=>String(claim.order_id)===String(id));
    if(buyerDetail&&view==='claim'&&st!=='CANCELLED'&&!existingClaim){
      orderClaim(page,o);
      return;
    }
    if(buyerDetail&&st==='SHIPPING'){
      heading.textContent='Đơn đang giao';
      page.append(el('p','store-catalog-note','UG'+id+' • '+o.shop+' • '+(labels[st]||st)));
      page.append(el('p','auth-role-notice','Chỉ xác nhận đã nhận khi bạn đã nhận được hàng.'));
    }else if(buyerDetail){
      if(st==='DELIVERED')heading.textContent='Đơn UG'+id+' đã nhận';
      page.append(el('p','store-catalog-note',[o.shop,labels[st]||st,date(o.created_at)].join(' • ')),
        el('p','auth-role-notice',st==='DELIVERED'?'Đã xác nhận nhận hàng. Bạn có thể chấm sao hoặc liên hệ shop khi cần hỗ trợ.':
          'Đơn được thanh toán bằng ví. Hãy gửi khiếu nại nếu cần quản trị viên xem xét.'));
    }
    count++;
    const c=card();c.classList.add('live-order');
    const head=el('header');head.append(el('h2','',o.shop),el('small','','Mã đơn UG'+id+' · '+date(o.created_at)));
    const status=el('strong','',waiting?'Chờ xác nhận hủy':labels[o.phase||st]||st);
    if(buyerList){
      c.classList.add('buyer-order-card');
      status.className='buyer-order-status';
      status.dataset.status=st;
      head.append(status);
      c.append(head);
    }else if(buyerDetail){
      c.classList.add('buyer-order-detail');
      head.append(status);
      c.append(head,managementTable(items,[
        ['Sản phẩm tại thời điểm mua',item=>item.name],
        [st==='DELIVERED'?'Đã mua':'Phân loại / số lượng',item=>st==='DELIVERED'?item.quantity:item.variant+' × '+item.quantity],
        ['Đơn giá',item=>currency(item.price)],
        ['Tổng dòng',item=>currency(lineTotal(item))]
      ],[],null,false));
    }else c.append(head,status);
    const reviews=el('details','live-card');
    if(buyerDetail&&st==='DELIVERED') reviews.append(el('summary','design-action','Đánh giá sản phẩm'));
    for(const i of items){
      if(buyerList)c.append(buyerOrderItem(i));
      else if(!buyerDetail)c.append(row(picture(i.image),el('span','',i.name+' · '+i.variant+' × '+i.quantity),el('strong','',currency(lineTotal(i)))));
      if(onlyId && i.return_item && role()==='seller'){
        if(i.restocked_quantity==null){
          const qty=field('quantity','Số lượng có thể bán lại sau khi nhận hàng hoàn','number');
          const input=qty.querySelector('input');input.min=0;input.max=i.quantity;input.step=1;
          c.append(submitForm([qty],'Xác nhận đã kiểm tra hàng hoàn',async d=>{
            if(!confirm('Xác nhận shop đã nhận hàng và nhập lại kho '+d.quantity+' sản phẩm?'))return;
            await api('shop/returns/'+i.order_item_id+'/inspection','POST',{quantity:Number(d.quantity)});await render();
          }));
        }else c.append(el('small','','Đã kiểm tra hàng hoàn · Nhập lại kho '+i.restocked_quantity));
      }
      if(buyerDetail&&st==='DELIVERED'){
        reviews.append(link('Đánh giá '+i.name,'#order/'+id+'?review='+i.order_item_id));
      }
    }
    const total=currency(items.reduce((sum,line)=>sum+lineTotal(line),Number(o.shipping_fee)-Number(o.discount)));
    if(buyerList){
      const footer=el('div','buyer-order-footer');
      footer.append(el('small','','Phí giao '+currency(o.shipping_fee)),
        el('strong','design-price','Tổng thanh toán: '+total),
        link('Xem chi tiết','#order/'+id,primary));
      c.append(footer);
    }else if(!buyerDetail) c.append(el('h3','','Tổng thanh toán '+total));
    if(onlyId && st!=='CANCELLED'){
      const progress=el('ol','order-progress');
      for(const step of ['PENDING','CONFIRMED','PROCESSING','SHIPPING','DELIVERED']){
        const marker=el('li','',labels[step]);if(step===(o.phase==='PROCESSING'?o.phase:st))marker.setAttribute('aria-current','step');progress.append(marker);}
      if(buyerDetail){
        const timeline=card();
        timeline.append(el('h2','',st==='DELIVERED'?'Lịch sử đơn':st==='SHIPPING'?'Tiến trình giao hàng':'Tiến trình riêng của '+o.shop),progress);
        c.append(timeline);
      }else c.append(progress);
    }
    if(buyerDetail){
      const payment=card();
      payment.append(el('h2','',st==='DELIVERED'?'Thanh toán':st==='SHIPPING'?'Kiện hàng':'Thông tin đơn được lưu cố định'),
        el('p','',[o.recipient_name,o.phone,o.address].filter(Boolean).join(' · ')),
        row(el('span','','Tiền hàng'),el('strong','',currency(items.reduce((sum,line)=>sum+lineTotal(line),0)))),
        row(el('span','','Phí giao'),el('strong','',currency(o.shipping_fee))),
        row(el('span','','Tổng đã trả'),el('strong','design-price',total)));
      c.append(payment);
      if(st==='DELIVERED') c.append(reviews);
    }else if(onlyId)c.append(el('p','',o.recipient_name+' · '+o.phone+' · '+o.address));
    else if(!buyerList)c.append(link('Xem chi tiết','#order/'+id));
    const actions=el('div','store-actions');
    function action(label,code){actions.append(button(label,async()=>{await api('shop/orders/'+id,'POST',{action:code});await render();}));}
    if(role()==='customer'){
      if(st==='PENDING'&&!waiting)action('Yêu cầu hủy đơn','cancel');
      if(st==='SHIPPING')action('Tôi đã nhận hàng','receive');
      if(buyerDetail){
        actions.append(button('Chat với shop',async()=>{
          const storeId=o.store_id||(await api('stores')).find(store=>store.name===o.shop)?.storeId;
          if(!storeId)throw Error('Không tìm thấy cửa hàng của đơn này.');
          location.hash='tin-nhan/'+(await api('shop/stores/'+storeId+'/room','POST',{})).id;
        }));
        if(existingClaim) actions.append(link('Xem khiếu nại','#don-hang?tab=claims&claim='+existingClaim.complaint_id));
        else if(st!=='CANCELLED') actions.append(link('Khiếu nại / Yêu cầu hoàn','#order/'+id+'?view=claim'));
      }
    }
    if(role()==='seller'){
      if(st==='PENDING'&&!waiting)action('Xác nhận đơn','confirm');
      if(st==='CONFIRMED'&&!o.phase)action('Chuẩn bị đơn','prepare');
      if(st==='SHIPPING'&&!o.phase)action('Đã bàn giao hàng','handover');
      if(st==='CONFIRMED')action('Giao cho vận chuyển','ship');
    }
    if(role()==='admin' && onlyId && st!=='CANCELLED') {
      if(st==='SHIPPING')actions.append(button('Xác minh đã nhận hàng',async()=>{
        if(!confirm('Xác nhận khách đã nhận đơn UG'+id+' và chuyển tiền còn lại cho shop?'))return;
        await api('shop/orders/'+id,'POST',{action:'verify-receipt'});await render();
      }));
      const exception=el('details','live-card');
      exception.append(el('summary','','Hủy đơn ngoại lệ'),submitForm([field('reason','Lý do hủy')],'Xác nhận hủy',async d=>{
        confirmRemoval(page,{
          title:'Hủy đơn ngoại lệ?',detail:'Đơn UG'+id+' · '+d.reason,
          confirmLabel:'Xác nhận hủy',cancelLabel:'Quay lại',
          remove:async()=>{
            await api('shop/orders/'+id,'POST',{action:'exception-cancel',reason:d.reason});
            await render();
            tell('Đã hủy đơn ngoại lệ.');
          }
        });
      }));
      c.append(exception);
    }
    if(role()==='admin'&&waiting){action('Duyệt hủy đơn','approve');action('Từ chối hủy','decline');}
    c.append(actions);page.append(c);
  }
  if(buyerList)orderCount.textContent=count+' đơn hàng';
  if(!count)page.append(el('p','','Chưa có đơn hàng trong mục này.'));
}
function claimDetails(page,claim,order){
  const orderCode='UG'+claim.order_id;
  const code='CP-'+String(claim.complaint_id).padStart(4,'0');
  const pending=claim.status==='PENDING';
  const status=pending?'Chờ quản trị viên duyệt':claim.status==='APPROVED'?'Đã duyệt hoàn tiền':'Đã từ chối';
  const content=card(), result=card(), actions=el('div','store-actions');
  content.append(el('h2','','Nội dung của bạn'),el('p','',claim.reason),
    el('p','','Số tiền yêu cầu '+currency(claim.requested)));
  result.append(el('h2','',pending?'Tiến trình xử lý':'Kết luận'),el('p','',status));
  if(claim.status==='APPROVED') result.append(el('p','','Số tiền đã hoàn '+currency(claim.refunded)));
  if(pending&&order?.store_id)actions.append(button('Trao đổi với shop',async()=>{
    const room=await api('shop/stores/'+order.store_id+'/room','POST',{});
    location.hash='tin-nhan/'+room.id;
  }));
  if(claim.status==='APPROVED') actions.append(link('Mở Ví UniGear','#vi',primary));
  actions.append(link('Về đơn '+orderCode,'#order/'+claim.order_id));
  page.replaceChildren(title('Khiếu nại '+code),
    el('p','store-catalog-note',orderCode+' • '+status));
  if(pending)page.append(content);
  page.append(result,actions);
}
function claimList(page,claims){
  for(const c of claims){
    const box=card();box.append(el('h2','','Đơn UG'+c.order_id),el('p','',c.reason),el('p','','Số tiền yêu cầu '+currency(c.requested)),el('strong','',c.status==='PENDING'?'Chờ quản trị viên duyệt':labels[c.status]));
    if(role()==='customer')box.append(link('Xem chi tiết','#don-hang?tab=claims&claim='+c.complaint_id));
    if(role()==='admin')box.append(link('Trao đổi liên quan hồ sơ','#quan-ly/hoi-thoai?claim='+c.complaint_id));
    if(role()==='admin')box.append(link(c.status==='PENDING'?'Xét yêu cầu hoàn tiền':'Xem kết quả',
      '#quan-ly/khieu-nai?claim='+c.complaint_id,primary));
    page.append(box);
  }if(!claims.length)page.append(el('p','','Chưa có khiếu nại.'));
}
