'use strict';

const lineTotal=l=>l.price*l.quantity;
function paymentIssue(page,kind,message,productName) {
  const balance=kind==='balance';
  const actions=el('div','store-actions');
  actions.append(link(balance?'Quay lại giỏ':'Cập nhật giỏ','#gio-hang',primary),
    link(balance?'Xem ví':'Chọn loại sản phẩm khác',balance?'#vi':productName?'#catalog?'+new URLSearchParams({q:productName}):'#catalog'));
  const notice=el('p','payment-case-notice',message);
  notice.setAttribute('role','status');
  page.replaceChildren(title(balance?'Ví chưa đủ số dư':'Có sản phẩm vừa hết hàng'),
    el('p','store-catalog-note',balance?'Thanh toán chưa thực hiện.':'Kiểm tra lại số lượng trong giỏ trước khi thanh toán.'),notice);
  if(balance){
    const help=card();
    help.append(el('h2','','Bạn có thể làm gì?'),
      el('p','store-catalog-note','Giảm số lượng đã chọn trong giỏ hoặc liên hệ quản trị viên để điều chỉnh số dư ví.'));
    page.append(help);
  }
  page.append(actions);
}

function mobileCart(page,lines,selected,subtotal,fees) {
  page.classList.add('live-mobile-cart');
  page.querySelector('h1').textContent='Giỏ hàng';
  const stores=new Map();
  for(const line of lines){
    if(!stores.has(line.shop))stores.set(line.shop,[]);
    stores.get(line.shop).push(line);
  }
  for(const items of stores.values()){
    const section=card(), heading=el('h2'), label=el('label'), checkbox=el('input');
    checkbox.type='checkbox';
    checkbox.checked=items.every(line=>line.selected);
    checkbox.indeterminate=!checkbox.checked&&items.some(line=>line.selected);
    label.append(checkbox,items[0].shopName);
    heading.append(label);section.append(heading);
    checkbox.onchange=async()=>{
      const checked=checkbox.checked;
      checkbox.disabled=true;
      try{
        for(const line of items.filter(item=>item.selected!==checked)){
          await api('shop/cart/'+line.variant,'PUT',{quantity:line.quantity,selected:checked});
        }
      }catch(error){tell(error.message);}
      await render();
    };
    for(const line of items){
      const item=el('div','mobile-cart-line');
      const details=el('div','mobile-cart-line-details');
      details.append(el('strong','',line.name),el('p','','Loại: '+line.option),
        el('p','',currency(line.price)+' × '+line.quantity),
        el('strong','mobile-cart-line-total','Thành tiền: '+currency(lineTotal(line))));
      const quantity=field('quantity','Số lượng','number',line.quantity);
      const input=quantity.querySelector('input');
      input.min=1;input.max=Math.max(1,line.stock);
      input.setAttribute('aria-label','Số lượng '+line.name+' · '+line.option);
      input.onchange=async()=>{
        if(!input.reportValidity()){input.value=line.quantity;return;}
        input.disabled=true;
        try{
          await api('shop/cart/'+line.variant,'PUT',{quantity:Number(input.value),selected:line.selected});
          await render();
        }catch(error){input.disabled=false;input.value=line.quantity;tell(error.message);}
      };
      item.append(el('div','mobile-cart-product'));
      item.firstElementChild.append(picture(line.image,'',line.name),details);
      item.append(quantity);
      section.append(item);
    }
    page.append(section);
  }
  const summary=card();
  summary.append(row(el('span','','Tiền hàng đã chọn'),el('strong','',currency(subtotal))),
    row(el('span','','Phí giao hàng'),el('strong','',currency([...fees.values()].reduce((sum,fee)=>sum+fee,0)))));
  const actions=el('div','store-actions');
  if(selected.length)actions.append(link('Tiếp tục thanh toán','#thanh-toan',primary),
    button('Xóa dòng đã chọn',()=>confirmCartRemoval(page,selected)));
  actions.append(link('Tiếp tục mua','#catalog'));
  page.append(summary,actions);
}

async function cartPage(page,checkout) {
  if(!requireBuyer())return;
  page.classList.add(checkout?'buyer-checkout':'buyer-cart');
  if(checkout&&sessionStorage.getItem(checkoutKey())){redirect('#kiem-tra-thanh-toan');return;}
  const lines=await api('shop/cart'),selected=lines.filter(l=>l.selected), subtotal=selected.reduce((s,l)=>s+lineTotal(l),0);
  const fees=new Map(selected.map(l=>[l.shop,Number(l.shipping)]));
  page.append(title(checkout?'Thanh toán bằng ví UniGear':'Giỏ hàng của bạn'));
  if(checkout&&!selected.length){redirect(lines.length?'#gio-hang':'#san-pham');return;}
  const unavailable=checkout&&selected.find(line=>line.quantity>line.stock);
  if(unavailable){
    paymentIssue(page,'stock',unavailable.name+' · '+unavailable.option+
      ' còn '+unavailable.stock+' sản phẩm, bạn đã chọn '+unavailable.quantity+'.',unavailable.name);
    return;
  }
  if(!lines.length){page.append(el('p','','Chưa có sản phẩm được chọn.'),link('Khám phá cửa hàng','#san-pham'));return;}
  if(!checkout){
    if(matchMedia('(max-width:480px)').matches){mobileCart(page,lines,selected,subtotal,fees);return;}
    page.append(el('p','store-catalog-note','Chỉnh số lượng hoặc chọn món muốn thanh toán. Món chưa chọn vẫn ở trong giỏ.'));
    const frame=el('div','table-scroll'),table=el('table','management-table cart-table');
    const headings=el('thead'),header=el('tr'),body=el('tbody');
    for(const label of ['Sản phẩm','Shop','Đơn giá × SL','Thành tiền']) header.append(el('th','',label));
    headings.append(header);table.append(headings,body);frame.append(table);
    for(const l of lines){
      const entry=el('tr'), item=el('td'), shop=el('td','',l.shopName);
      const controls=el('td'), amount=el('td','',currency(lineTotal(l)));
      async function change(quantity,selected){
        await api('shop/cart/'+l.variant,'PUT',{quantity,selected});
        await render();
      }
      const check=el('input');
      check.type='checkbox';check.checked=l.selected;check.setAttribute('aria-label','Chọn '+l.name);
      check.onchange=()=>change(l.quantity,check.checked).catch(e=>{check.checked=l.selected;tell(e.message);});
      const info=el('div','cart-item');
      const labels=el('div');
      labels.append(el('strong','',l.name),el('small','',l.option));
      info.append(check,picture(l.image),labels);
      item.append(info);
      const n=field('quantity','Số lượng','number',l.quantity), input=n.querySelector('input');
      input.min=1;input.max=l.stock;input.setAttribute('aria-label','Số lượng '+l.name);
      input.onchange=()=>change(Number(input.value),l.selected).catch(e=>{input.value=l.quantity;tell(e.message);});
      controls.append(el('span','',currency(l.price)+' / sản phẩm'),n);
      amount.append(button('Xóa',()=>change(0,false)));
      entry.append(item,shop,controls,amount);
      body.append(entry);
    }
    const summary=card();
    summary.append(el('h2','','Tóm tắt giỏ đã chọn'),
      row(el('span','','Tiền hàng'),el('strong','',currency(subtotal))),
      row(el('span','','Số shop'),el('strong','',fees.size+' shop')),
      row(el('span','','Phí giao theo từng shop'),el('strong','','Tính ở bước tiếp theo')));
    const actions=el('div','store-actions');
    if(selected.length){
      const count=selected.reduce((sum,line)=>sum+line.quantity,0);
      actions.append(link('Thanh toán ('+count+' sản phẩm)','#thanh-toan',primary),
        button('Xóa dòng đã chọn',()=>confirmCartRemoval(page,selected),'design-action buyer-remove'));
    }
    actions.append(link('Tiếp tục mua','#catalog'));
    page.append(frame,summary,actions);
    return;
  }
  const [wallet,addresses]=await Promise.all([api('shop/wallet'),api('shop/addresses')]);
  const quote=await api('shop/quote','POST');
  if(Number(wallet.balance)<Number(quote.total)){
    paymentIssue(page,'balance','Bạn cần '+currency(quote.total)+
      ', ví hiện có '+currency(wallet.balance)+'. Còn thiếu '+currency(quote.total-wallet.balance)+'.');
    return;
  }
  page.append(el('p','store-catalog-note','Một lần thanh toán. Đơn hàng và phí giao được tính theo từng shop.'));
  const shops=quote.groups.map(group=>{
    const summary=card();
    const items=selected.filter(line=>String(line.shop)===String(group.shop));
    summary.append(el('h2','',group.name+(items.length===1?' • '+items[0].quantity+' × '+items[0].name+' / '+items[0].option:'')));
    if(items.length>1)for(const line of items)summary.append(el('p','store-catalog-note',line.quantity+' × '+line.name+' · '+line.option));
    summary.append(row(el('span','','Tiền hàng'),el('strong','',currency(group.subtotal))),
      row(el('span','','Phí giao của shop'),el('strong','',currency(group.shipping))),
      row(el('span','','Tổng đơn '+group.name),el('strong','design-price',currency(group.total))));
    return summary;
  });
  const preview=card();
  const difference=wallet.balance-quote.total;
  preview.append(el('h2','','Ví UniGear'),
    row(el('span','','Số dư khả dụng'),el('strong','',currency(wallet.balance))),
    row(el('span','','Tổng thanh toán'),el('strong','design-price',currency(quote.total))),
    row(el('span','',difference>=0?'Số dư sau thanh toán':'Còn thiếu'),el('strong','',currency(Math.abs(difference)))));
  const name=field('name','Người nhận','text',account.name), phone=field('phone','Số điện thoại','tel',account.phone||'');
  const address=field('address','Địa chỉ giao hàng');
  const fields=[name,phone];
  const defaultAddress=addresses.find(a=>a.is_default);
  if(addresses.length){const select=selectField('saved','Chọn địa chỉ',[['new','Nhập địa chỉ'],...addresses.map(a=>[a.address_id,[a.detail,a.ward,a.district,a.province].join(', ')])]);
    const input=select.querySelector('select');
    input.onchange=()=>address.querySelector('input').value=input.value==='new'?'':input.selectedOptions[0].text;
    if(defaultAddress){input.value=defaultAddress.address_id;input.onchange();}
    fields.push(select);}
  fields.push(address);
  const form=submitForm(fields,'Xác nhận thanh toán',async data=>{
    const key=checkoutKey();
    if(sessionStorage.getItem(key)){redirect('#kiem-tra-thanh-toan');return;}
    const attempt={name:data.name,phone:data.phone,address:data.address,requestId:crypto.randomUUID(),quoteToken:quote.token};
    sessionStorage.setItem(key,JSON.stringify(attempt));
    try { finishCheckout(await api('shop/checkout','POST',attempt)); }
    catch(error) {
      if(error.status===401||!error.status||error.status>=500){redirect('#kiem-tra-thanh-toan');return;}
      sessionStorage.removeItem(key);
      if(error.status===409){
        const latest=await api('shop/cart');
        const unavailable=latest.find(line=>line.selected&&line.quantity>line.stock);
        if(unavailable){paymentIssue(page,'stock',error.message,unavailable.name);return;}
      }
      throw error;
    }
  });
  form.classList.add('checkout-form');
  const delivery=card();
  const addressSummary=el('p','store-catalog-note');
  const editor=el('details','checkout-address-editor');
  editor.append(el('summary','design-action','Thay đổi địa chỉ'),...fields);
  editor.open=!defaultAddress||!account.phone;
  function updateAddressSummary(){
    addressSummary.textContent=fields.map(field=>field.querySelector('input')?.value).filter(Boolean).join(' • ');
  }
  editor.addEventListener('input',updateAddressSummary);
  editor.addEventListener('change',updateAddressSummary);
  editor.addEventListener('invalid',()=>{editor.open=true;},true);
  updateAddressSummary();
  delivery.append(el('h2','','Địa chỉ nhận hàng'),addressSummary,editor);
  form.prepend(delivery,...shops,preview);
  form.append(link('Quay lại giỏ hàng','#gio-hang'));
  page.append(form);
}
function checkoutKey(){return 'unigear-checkout:'+account.id;}
function finishCheckout(receipt){
  sessionStorage.removeItem(checkoutKey());
  redirect('#dat-hang/'+receipt.orders);
}
async function checkoutStatus(page){
  if(location.hash.includes('?from=scenarios')&&(!account||role()!=='customer'||!sessionStorage.getItem(checkoutKey()))){
    const state=card(), actions=el('div','store-actions');
    state.append(el('h2','','Trạng thái'),el('p','','Hiện chưa có lần thanh toán cần xác minh.'));
    actions.append(link('Mở thanh toán','#thanh-toan',primary),link('Về danh sách đơn','#don-hang'));
    page.append(title('Đang kiểm tra kết quả thanh toán'),
      el('p','store-catalog-note','Kết nối bị gián đoạn có thể khiến kết quả chưa được xác nhận.'),
      el('p','remove-confirmation-note','Khi có giao dịch đang chờ, hệ thống sẽ tra lại kết quả lần thanh toán đó.'),state,actions);
    return;
  }
  if(!requireBuyer())return;
  const attempt=JSON.parse(sessionStorage.getItem(checkoutKey())||'null');
  if(!attempt){redirect(location.hash.includes('?from=scenarios')?'#thanh-toan':'#don-hang');return;}
  page.classList.add('checkout-status-page');
  page.append(title('Đang kiểm tra kết quả thanh toán'),
    el('p','store-catalog-note','Kết quả thanh toán chưa được xác nhận.'));
  const notice=el('p','remove-confirmation-note','Hãy dùng lại lần thanh toán này để kiểm tra đúng kết quả đã ghi nhận.');
  const frame=card();
  const status=el('p','','Đang xác minh giao dịch…');
  status.setAttribute('role','status');
  frame.append(el('h2','','Trạng thái'),el('p','store-catalog-note','Mã lần thanh toán '+attempt.requestId),status);
  let checking=false;
  const stillHere=()=>location.hash.split('?')[0]==='#kiem-tra-thanh-toan'&&sessionStorage.getItem(checkoutKey())!==null;
  const retry=button('Thử lại lần thanh toán này',async()=>{
    try {finishCheckout(await api('shop/checkout','POST',attempt));}
    catch(error){
      if(error.status&&error.status!==401&&error.status<500){
        sessionStorage.removeItem(checkoutKey());
        retry.hidden=true;
        status.textContent=error.message;
        page.append(link('Quay lại giỏ hàng','#gio-hang'));
      } else throw error;
    }
  });
  retry.hidden=true;
  const check=async()=>{
    if(checking||!stillHere())return;
    checking=true;
    checkButton.disabled=true;
    retry.disabled=true;
    try {
      const receipt=await api('shop/checkout/'+attempt.requestId);
      if(!stillHere())return;
      if(receipt.orders){finishCheckout(receipt);return;}
      status.textContent='Chưa có kết quả. Bạn có thể thử lại lần thanh toán này.';
      retry.hidden=false;
    } catch {status.textContent='Chưa kết nối được. Vui lòng kiểm tra lại khi có mạng.';}
    finally {
      checking=false;
      checkButton.disabled=false;
      retry.disabled=false;
    }
  };
  const checkButton=button('Kết nối lại / kiểm tra',check,primary);
  const actions=el('div','store-actions');
  actions.append(checkButton,retry,link('Về danh sách đơn','#don-hang'));
  page.append(notice,frame,actions);
  window.addEventListener('online',()=>{if(location.hash==='#kiem-tra-thanh-toan')check();},{once:true});
  await check();
}
