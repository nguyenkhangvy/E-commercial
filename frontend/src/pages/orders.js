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
    next.append(link('Về chi tiết sản phẩm','#p/'+item.product_id,primary),link('Đơn đã nhận','#order/'+order.order_id));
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

const orderTabs=[['all','Tất cả'],['pending','Chờ xác nhận'],['shipping','Đang giao'],['received','Đã nhận'],
  ['cancelled','Đã hủy'],['claims','Khiếu nại']];
const orderTabStatus={pending:['PENDING'],shipping:['CONFIRMED','SHIPPING'],received:['DELIVERED'],cancelled:['CANCELLED']};
const orderSteps=['PENDING','CONFIRMED','SHIPPING','DELIVERED'];
const orderTotal=items=>items.reduce((sum,line)=>sum+lineTotal(line),Number(items[0].shipping_fee)-Number(items[0].discount));

function orderProgress(status) {
  const progress=el('ol','order-progress');
  for(const step of orderSteps){
    const marker=el('li','',labels[step]);
    if(step===status)marker.setAttribute('aria-current','step');
    progress.append(marker);
  }
  return progress;
}

function orderClaim(page,order) {
  const id=order.order_id;
  page.replaceChildren(title('Gửi khiếu nại'),
    el('p','store-catalog-note','UG'+id+' · '+order.shop),
    el('p','auth-role-notice','Quản trị viên sẽ đọc khiếu nại, xem tin nhắn giữa bạn và shop rồi trả lời. Mỗi đơn gửi được một khiếu nại.'));
  const orderField=field('order','Mã đơn','text','UG'+id);
  orderField.querySelector('input').readOnly=true;
  const fields=[orderField,textField('reason','Nội dung khiếu nại',1000)];
  const form=submitForm(fields,'Gửi khiếu nại',async data=>{
    const claim=await api('shop/claims/'+id,'POST',{reason:data.reason});
    location.hash='don-hang?tab=claims&claim='+claim.complaint_id;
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
// One card of the list: shop, code, status, products, then whatever goes in the footer
function buyerOrderCard(shop,code,statusLabel,status,items,footerParts){
  const box=el('section','live-card live-order buyer-order-card'),header=el('header'),footer=el('div','buyer-order-footer');
  const badge=el('strong','buyer-order-status',statusLabel);
  badge.dataset.status=status;
  header.append(el('h2','',shop),el('small','',code),badge);
  footer.append(...footerParts);
  box.append(header,...items.map(buyerOrderItem),footer);
  return box;
}
// What the customer can do with an order: cancel it before it ships, confirm that it arrived
function buyerOrderButtons(page,order){
  const path='shop/orders/'+order.order_id, buttons=[];
  if(['PENDING','CONFIRMED'].includes(order.status))buttons.push(button('Hủy đơn',()=>confirmRemoval(page,{
    title:'Hủy đơn UG'+order.order_id+'?',detail:order.shop,
    warning:'Đơn bị hủy ngay và toàn bộ tiền được hoàn về ví UniGear của bạn.',
    confirmLabel:'Xác nhận hủy đơn',cancelLabel:'Giữ đơn',
    remove:async()=>{await api(path,'POST',{action:'cancel'});await render();tell('Đã hủy đơn và hoàn tiền về ví.');}
  })));
  if(order.status==='SHIPPING')buttons.push(button('Tôi đã nhận hàng',()=>confirmRemoval(page,{
    title:'Đã nhận đơn UG'+order.order_id+'?',detail:'Tiền của đơn sẽ được chuyển cho shop '+order.shop+'.',
    confirmLabel:'Xác nhận đã nhận',cancelLabel:'Chưa nhận',
    remove:async()=>{await api(path,'POST',{action:'receive'});await render();tell('Đơn đã hoàn tất. Bạn có thể đánh giá sản phẩm.');}
  }),primary));
  return buttons;
}

async function ordersPage(page,filter,onlyId,reviewId,view,claimId,initialStars) {
  const [lines,claims]=await Promise.all([api('shop/orders'),api('shop/claims')]);
  const groups=new Map();
  for(const line of lines){
    if(!groups.has(line.order_id))groups.set(line.order_id,[]);
    groups.get(line.order_id).push(line);
  }
  if(!onlyId){orderList(page,filter,groups,claims,claimId);return;}
  const items=groups.get(Number(onlyId));
  if(!items){
    page.append(title('Không tìm thấy đơn hàng'),link('Về danh sách đơn hàng','#don-hang',primary));
    return;
  }
  const order=items[0], claim=claims.find(item=>item.order_id===order.order_id);
  const reviewItem=order.status==='DELIVERED'&&items.find(item=>String(item.order_item_id)===reviewId&&!item.rating);
  if(reviewItem)orderRating(page,order,reviewItem,initialStars);
  else if(view==='claim'&&order.status!=='CANCELLED'&&!claim)orderClaim(page,order);
  else orderDetail(page,order,items,claim);
}

function orderList(page,filter,groups,claims,claimId) {
  const heading=el('header','buyer-order-heading'), count=el('small','store-catalog-note');
  const tabs=el('nav','live-tabs buyer-order-tabs');
  tabs.setAttribute('aria-label','Trạng thái đơn hàng');
  for(const [id,label] of orderTabs){
    const tab=link(label,'#don-hang?tab='+id);
    if(id===filter)tab.setAttribute('aria-current','page');
    tabs.append(tab);
  }
  heading.append(title('Đơn hàng của tôi'),count);
  page.append(heading,tabs);
  if(filter==='claims'){
    const opened=claims.find(item=>String(item.complaint_id)===claimId);
    if(opened){claimDetails(page,opened);return;}
    count.textContent=claims.length+' khiếu nại';
    for(const claim of claims){
      page.append(buyerOrderCard(claim.shop||'UniGear',(claim.order_id?'UG'+claim.order_id+' · ':'')+claimCode(claim.complaint_id),
        claimLabels[claim.status],claim.status,groups.get(claim.order_id)||[],
        [el('small','','Gửi lúc '+date(claim.created_at)),link('Xem khiếu nại','#don-hang?tab=claims&claim='+claim.complaint_id,primary)]));
    }
    if(!claims.length)page.append(el('p','','Chưa có khiếu nại.'));
    return;
  }
  const shown=[...groups.values()].filter(([order])=>!orderTabStatus[filter]||orderTabStatus[filter].includes(order.status));
  count.textContent=shown.length+' đơn hàng';
  for(const items of shown){
    const [order]=items, box=buyerOrderCard(order.shop,'Mã đơn UG'+order.order_id+' · '+date(order.created_at),
      labels[order.status],order.status,items,[el('small','','Phí giao '+currency(order.shipping_fee)),
        el('strong','design-price','Tổng thanh toán: '+currency(orderTotal(items))),
        link('Xem chi tiết','#order/'+order.order_id,primary)]);
    const buttons=buyerOrderButtons(page,order);
    if(buttons.length){const actions=el('div','store-actions');actions.append(...buttons);box.append(actions);}
    page.append(box);
  }
  if(!shown.length)page.append(el('p','','Chưa có đơn hàng trong mục này.'));
}

function orderDetail(page,order,items,claim) {
  const id=order.order_id, status=order.status;
  const heading={SHIPPING:'Đơn đang giao',DELIVERED:'Đơn UG'+id+' đã nhận'}[status]||'Chi tiết đơn UG'+id;
  const note={PENDING:'Đơn đã được thanh toán bằng ví và đang chờ shop xác nhận.',
    CONFIRMED:'Shop đã xác nhận và đang chuẩn bị hàng.',
    SHIPPING:'Chỉ xác nhận đã nhận khi bạn đã nhận được hàng.',
    DELIVERED:'Bạn đã nhận hàng. Bạn có thể chấm sao hoặc liên hệ shop khi cần hỗ trợ.',
    CANCELLED:'Đơn đã hủy, tiền đã hoàn về ví.'+(order.cancel_reason?' Lý do: '+apiMessage(order.cancel_reason):'')}[status];
  page.append(link('Về danh sách đơn hàng','#don-hang'),title(heading),
    el('p','store-catalog-note',['UG'+id,order.shop,labels[status],date(order.created_at)].join(' • ')),
    el('p','auth-role-notice',note));
  const box=card(), head=el('header');
  box.classList.add('live-order','buyer-order-detail');
  head.append(el('h2','',order.shop),el('strong','',labels[status]));
  box.append(head,managementTable(items,[
    ['Sản phẩm tại thời điểm mua',item=>item.name],['Phân loại / số lượng',item=>item.variant+' × '+item.quantity],
    ['Đơn giá',item=>currency(item.price)],['Tổng dòng',item=>currency(lineTotal(item))]
  ],[],null,false));
  if(status!=='CANCELLED'){
    const timeline=card();
    timeline.append(el('h2','','Tiến trình đơn hàng'),orderProgress(status));
    box.append(timeline);
  }
  const payment=card();
  payment.append(el('h2','','Giao hàng và thanh toán'),
    el('p','',[order.recipient_name,order.phone,order.address].filter(Boolean).join(' · ')),
    row(el('span','','Tiền hàng'),el('strong','',currency(items.reduce((sum,line)=>sum+lineTotal(line),0)))),
    row(el('span','','Phí giao'),el('strong','',currency(order.shipping_fee))),
    row(el('span','','Tổng đã trả'),el('strong','design-price',currency(orderTotal(items)))));
  box.append(payment);
  if(status==='DELIVERED'){
    const reviews=el('details','live-card');
    reviews.append(el('summary','design-action','Đánh giá sản phẩm'));
    for(const item of items)reviews.append(item.rating
      ?el('p','',item.name+' • ★ '+item.rating+' / 5 • Đã đánh giá')
      :link('Đánh giá '+item.name,'#order/'+id+'?review='+item.order_item_id));
    box.append(reviews);
  }
  const actions=el('div','store-actions');
  actions.append(...buyerOrderButtons(page,order),button('Chat với shop',()=>openShopChat(order.store_id)));
  if(claim)actions.append(link('Xem khiếu nại','#don-hang?tab=claims&claim='+claim.complaint_id));
  else if(status!=='CANCELLED')actions.append(link('Khiếu nại','#order/'+id+'?view=claim'));
  box.append(actions);
  page.append(box);
}

function claimDetails(page,claim){
  const content=card(), answer=card(), actions=el('div','store-actions');
  content.append(el('h2','','Nội dung của bạn'),el('p','',claim.reason));
  answer.append(el('h2','','Phản hồi của quản trị viên'),
    el('p','',claim.status==='PENDING'?'Khiếu nại đang chờ xử lý.':claimLabels[claim.status]+': '+claim.admin_note));
  if(claim.store_id)actions.append(button('Trao đổi với shop',()=>openShopChat(claim.store_id)));
  if(claim.order_id)actions.append(link('Về đơn UG'+claim.order_id,'#order/'+claim.order_id));
  actions.append(link('Tất cả khiếu nại','#don-hang?tab=claims'));
  page.replaceChildren(title('Khiếu nại '+claimCode(claim.complaint_id)),
    el('p','store-catalog-note',[claim.order_id&&'UG'+claim.order_id,claim.shop,claimLabels[claim.status]].filter(Boolean).join(' • ')),
    content,answer,actions);
}
