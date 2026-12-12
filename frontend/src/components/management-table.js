function managementTable(items,columns,filters=[],storageKey,interactive=true,options) {
  const box=el('section'), query=field('q','Tìm kiếm','search'), form=el('form','table-filters'), extra=el('div','table-filter-row');
  const feedback=el('p','receipt-notice table-feedback');
  feedback.hidden=true;
  feedback.setAttribute('role','status');
  const searchInput=query.querySelector('input');
  searchInput.required=false;
  if(options)searchInput.placeholder=options.placeholder;
  const dates=options?.dateKey?['from','to'].map((name,index)=>
    field(name,options.dateLabels?.[index]||['Từ ngày','Đến ngày'][index],'date')):[];
  for(const dateField of dates)dateField.querySelector('input').required=false;
  const apply=el('button',primary,'Tìm / áp dụng');
  apply.type='submit';
  const searchRow=el('div','table-control-row');
  searchRow.append(query,apply);
  if(options?.action)searchRow.append(options.action);
  searchRow.classList.toggle('table-control-row-extra',Boolean(options?.action||options&&!options.sorts));
  form.append(searchRow);
  for(const [key,label] of filters){
    const choices=[...new Set(items.map(i=>String(i[key]??'')))].filter(Boolean);
    extra.append(selectField(key,label,[['','Tất cả'],...choices.map(k=>[k,labels[k]||k])]));
  }
  const dateAnchor=extra.children[(options?.datePosition??(options?.datesFirst?1:0))-1];
  if(dateAnchor)dateAnchor.after(...dates);
  else extra.append(...dates);
  if(extra.childElementCount)form.append(extra);
  if(options){
    const reset=el('button','design-action','Đặt lại');
    reset.type='reset';
    if(options.secondarySorts){
      const sortRow=el('div','table-sort-pair');
      sortRow.append(selectField('sort','Sắp xếp 1',options.sorts),
        selectField('secondarySort','Sắp xếp 2',options.secondarySorts));
      form.append(sortRow);
    }else if(options.sorts){
      const sortRow=el('div','table-control-row');
      sortRow.append(selectField('sort','Sắp xếp nhiều tiêu chí',options.sorts),reset);
      form.append(sortRow);
    }else searchRow.append(reset);
    form.onreset=()=>requestAnimationFrame(applyFilters);
  }
  const frame=el('div','table-scroll'), table=el('table','management-table'),body=el('tbody'),head=el('tr'),thead=el('thead');
  for(const [name] of columns)head.append(el('th','',name));
  thead.append(head);table.append(thead,body);frame.append(table);
  const toolbar=el('div','table-pagination'),stats=el('span'),size=selectField('size','Mỗi trang',[10,20,50,100].map(n=>[n,n]));
  const saved=storageKey?JSON.parse(sessionStorage.getItem(storageKey)||'{}'):options?.defaults||{};
  for(const input of form.elements){if(input.name&&saved[input.name]!=null)input.value=saved[input.name];}
  if([10,20,50,100].includes(saved.size))size.querySelector('select').value=saved.size;
  let page=saved.page||1;
  const previous=button('‹',()=>{page--;draw();}),next=button('›',()=>{page++;draw();});
  previous.setAttribute('aria-label','Trang trước');next.setAttribute('aria-label','Trang sau');
  const sizes=el('div','seller-page-sizes'), numbers=el('div','seller-page-numbers');
  if(options){
    for(const value of [10,20,50,100]){
      const choice=button(value===10?'10 / trang':String(value),()=>{
        size.querySelector('select').value=value;
        applyFilters();
      });
      choice.dataset.size=value;
      sizes.append(choice);
    }
    toolbar.append(stats,sizes,previous,numbers,next);
  }else toolbar.append(stats,size,previous,next);
  if(interactive) box.append(feedback,form,frame,toolbar);
  else box.append(frame);
  function draw(){
    const state=Object.fromEntries(new FormData(form)),needle=state.q.toLocaleLowerCase('vi').trim();
    const matches=items.filter(i=>Object.values(i).join(' ').toLocaleLowerCase('vi').includes(needle)&&filters.every(([key])=>!state[key]||String(i[key])===state[key]));
    if(options?.dateKey&&(state.from||state.to)){
      for(let index=matches.length-1;index>=0;index--){
        const day=String(matches[index][options.dateKey]||'').slice(0,10);
        if(!day||(state.from&&day<state.from)||(state.to&&day>state.to))matches.splice(index,1);
      }
    }
    if(options?.sort)matches.sort((a,b)=>options.sort(a,b,state.sort,state.secondarySort));
    const count=interactive?Number(size.querySelector('select').value):Math.max(1,items.length);
    const pages=Math.max(1,Math.ceil(matches.length/count));
    page=Math.min(Math.max(1,page),pages);
    if(options?.feedback){
      const filtered=Boolean(needle||state.from||state.to||filters.some(([key])=>state[key]));
      feedback.hidden=page===1&&!filtered;
      feedback.textContent=page>1?'Trang '+page+' / '+pages+' • '+count+' kết quả mỗi trang':
        filtered?'Đã áp dụng bộ lọc • '+matches.length+' kết quả':'';
    }
    if(options){
      for(const choice of sizes.children)choice.setAttribute('aria-pressed',String(Number(choice.dataset.size)===count));
      numbers.replaceChildren();
      const start=Math.max(1,Math.min(page-1,pages-2));
      for(let n=start;n<=Math.min(pages,start+2);n++){
        const pageButton=button(String(n),()=>{page=n;draw();});
        pageButton.setAttribute('aria-label','Trang '+n);
        if(n===page)pageButton.setAttribute('aria-current','page');
        numbers.append(pageButton);
      }
    }
    if(storageKey)sessionStorage.setItem(storageKey,JSON.stringify({...state,page,size:count}));
    body.replaceChildren();
    for(const item of matches.slice((page-1)*count,page*count)){
      const tr=el('tr');for(const [,value] of columns){const td=el('td');const result=value(item);td.append(result??'—');tr.append(td);}body.append(tr);}
    if(!matches.length){const tr=el('tr'),td=el('td','','Không có kết quả.');td.colSpan=columns.length;tr.append(td);body.append(tr);}
    previous.disabled=page===1;next.disabled=page*count>=matches.length;
    stats.textContent=matches.length?'Hiển thị '+((page-1)*count+1)+'–'+Math.min(matches.length,page*count)+' / '+matches.length+' kết quả':'0 kết quả';
  }
  function applyFilters(){page=1;draw();}
  form.onsubmit=e=>{e.preventDefault();applyFilters();};
  searchInput.addEventListener('input',applyFilters);
  extra.onchange=size.onchange=applyFilters;
  if(options?.sorts)form.elements.sort.onchange=applyFilters;
  if(options?.secondarySorts)form.elements.secondarySort.onchange=applyFilters;
  draw();return box;
}

function shoppingPolicy(page) {
  page.append(title('Chính sách mua sắm'));
  for(const [name,body] of [
    ['Thanh toán và ví','Bạn thanh toán bằng ví UniGear. Tiền hàng và phí giao được tính riêng cho từng cửa hàng.'],
    ['Khiếu nại và hoàn tiền','Trong chi tiết đơn, nhập lý do và số tiền muốn hoàn. Khi quản trị viên duyệt, bạn có thể xem khoản hoàn trong lịch sử ví.'],
    ['Hỗ trợ sau mua','Bạn có thể nhắn tin cho shop từ trang cửa hàng. Sau khi nhận hàng, hãy vào chi tiết đơn để chấm từ 1 đến 5 sao.']
  ]) {const c=card();c.append(el('h2','',name),el('p','',body));page.append(c);}
  page.append(link('Tiếp tục mua','#san-pham',primary));
}
function confirmRemoval(page, {title: headingText, detail, warning, confirmLabel, cancelLabel, remove}) {
  if(warning){
    const section=el('section','removal-screen'), heading=title(headingText);
    const previousFocus=document.activeElement;
    heading.tabIndex=-1;
    const close=()=>{
      section.remove();
      if(previousFocus?.isConnected)previousFocus.focus();
    };
    const cancel=button(cancelLabel,close);
    const confirm=button(confirmLabel,async()=>{
      cancel.disabled=true;
      try{
        await remove();
        close();
      }finally{
        cancel.disabled=false;
      }
    },'design-action removal-danger');
    section.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&!cancel.disabled){event.preventDefault();close();}
    });
    section.append(heading,el('p','store-catalog-note',detail),
      el('p','rating-notice',warning),sellerActions(confirm,cancel));
    page.append(section);
    window.scrollTo(0,0);
    heading.focus();
    return;
  }

  const dialog=el('dialog','cart-confirm'),heading=el('h2','',headingText);
  heading.id='removal-confirm-title';
  dialog.setAttribute('aria-labelledby',heading.id);
  const cancel=button(cancelLabel,()=>dialog.close());
  const confirmButton=button(confirmLabel,async()=>{
    cancel.disabled=true;
    dialog.oncancel=event=>event.preventDefault();
    try {
      await remove();
      dialog.close();
    } finally {
      cancel.disabled=false;
      dialog.oncancel=null;
    }
  },primary);
  dialog.append(heading,el('p','',detail),row(confirmButton,cancel));
  dialog.onclose=()=>dialog.remove();
  page.append(dialog);
  dialog.showModal();
  cancel.focus();
}
function confirmCartRemoval(page,lines) {
  confirmRemoval(page,{
    title:'Xóa sản phẩm đã chọn khỏi giỏ?',
    detail:lines.length+' dòng · '+[...new Set(lines.map(l=>l.shopName))].join(', '),
    warning:lines.map(line=>line.name+' × '+line.quantity).join(', ')+' sẽ được bỏ khỏi giỏ. Các sản phẩm chưa chọn vẫn còn.',
    confirmLabel:'Xóa '+lines.length+' dòng đã chọn',
    cancelLabel:'Giữ sản phẩm',
    remove:async()=>{
      await api('shop/cart/remove-selected','POST',{variants:lines.map(l=>l.variant)});
      await render();
      const current=byId('screen').querySelector('.buyer-cart');
      if(current){
        current.querySelector('h1').textContent='Đã cập nhật giỏ hàng';
        const notice=el('p','receipt-notice removal-receipt','Đã xóa '+lines.length+' dòng được chọn.');
        notice.setAttribute('role','status');
        current.querySelector('h1').after(notice);
      }
    }
  });
}
async function archivedProducts(page) {
  const data=await api('shop/management/archive');
  sellerHeading(page,'Dữ liệu đã xóa mềm','Lịch sử đơn và giao dịch được giữ nguyên');
  page.append(managementTable(data,[
    ['Dữ liệu',r=>r.name],['Loại',r=>r.variant_id?'Phân loại':'Sản phẩm'],['Ngày vô hiệu hóa',r=>new Date(r.deleted_at).toLocaleDateString('vi-VN')],
    ['Thao tác',r=>button('Khôi phục',async()=>{
      const base='shop/management/products/'+r.product_id;
      await api(base+(r.variant_id?'/variants/'+r.variant_id+'/restore':'/visibility'),'PUT',{action:'restore'});
      location.hash=sellerProducts;
      tell('Đã khôi phục.');
    },'design-action seller-table-action')]],[],null,false),sellerActions(link('Quay lại sản phẩm',sellerProducts)));
}
async function sellerRatings(page,id,variant) {
  const base='shop/management/products/'+encodeURIComponent(id);
  const [detail,reviews]=await Promise.all([api(base),api(base+'/ratings')]);
  const {average,count}=sellerRatingStats(reviews);
  if(role()==='seller'){
    sellerHeading(page,'Sản phẩm / '+detail.product.name+' / Điểm sao','UniGear • DEMO_VND');
    page.append(el('p','rating-notice','★ '+average+' / 5 • '+count+' lượt chấm • Khách đã nhận sản phẩm'),
      managementTable(reviews,[['Khách / sản phẩm',r=>r.full_name+' • '+detail.product.name],['Điểm',r=>r.rating+'/5'],
        ['Ngày chấm',r=>new Date(r.created_at).toLocaleDateString('vi-VN')]],[],null,false),
      sellerActions(link('Về sản phẩm',sellerProductUrl(id,{detail:1,...(variant?{variant}:{})}))));
    return;
  }
  page.append(title(detail.product.name+' / Điểm sao'),el('h2','','★ '+average+' / 5 · '+count+' lượt chấm'),
    managementTable(reviews,[['Khách hàng',r=>r.full_name],['Phân loại',r=>r.variant],['Điểm',r=>r.rating+'/5'],['Ngày chấm',r=>date(r.created_at)],['Nhận xét',r=>r.comment]]),
    link('Về sản phẩm','#sua-san-pham/'+id));
}
async function claimThread(page,id) {
  page.classList.add('inbox-page');
  const messages=await api('shop/claims/'+encodeURIComponent(id)+'/conversation');
  managementHeading(page,'Trao đổi liên quan hồ sơ',claimCode(id)+' • Lịch sử truy cập được ghi lại');
  page.append(el('p','rating-notice','Chỉ đọc hội thoại giữa người mua và cửa hàng của đơn trong hồ sơ này.'));
  for(const m of messages){
    const c=card();
    c.append(el('h2','',[(m.sender_side==='STORE'?'Cửa hàng':'Người mua'),messageTime(m.sent_at),m.sent_at?new Date(m.sent_at).toLocaleDateString('vi-VN'):''].filter(Boolean).join(' • ')),el('p','',m.content));
    page.append(c);
  }
  if(!messages.length)page.append(el('p','','Chưa có tin nhắn giữa người mua và cửa hàng của đơn này.'));
  page.append(sellerActions(link('Quay về hồ sơ','#quan-ly/khieu-nai?claim='+encodeURIComponent(id),primary)));
}
function shopStatus(shop){
  return ({close:'Đã đóng',freeze:'Đã tạm khóa'})[shop.restriction]
    ||({PENDING:'Chờ duyệt',SUSPENDED:'Cần bổ sung'})[shop.status]
    ||labels[shop.status]||shop.status;
}
function shopAvailabilityButton(page,shop,action){
  const label=({open:'Mở lại cửa hàng',freeze:'Tạm khóa cửa hàng',close:'Đóng cửa hàng'})[action];
  return button(label,()=>confirmRemoval(page,{
    title:action==='close'?label+' '+shop.name+'?':label+'?',
    detail:action==='close'?'SHOP-'+String(shop.store_id).padStart(4,'0')+' • Ngừng nhận đơn mới':shop.name,
    warning:action==='close'?'Hoàn tất các đơn và xử lý số tiền đang chờ trước khi đóng. Lịch sử đơn hàng và giao dịch vẫn được lưu.':null,
    confirmLabel:action==='close'?'Xác nhận đóng cửa hàng':label,
    cancelLabel:action==='close'?'Giữ cửa hàng':'Quay lại',
    remove:async()=>{
      try{
        await api('shop/stores/'+shop.store_id+'/availability','PUT',{action});
      }catch(error){
        if(action!=='close'||!error.message.includes('Còn đơn đang xử lý'))throw error;
        const blocked=el('section');
        const reason=el('p','rating-notice',error.message);
        reason.setAttribute('role','alert');
        blocked.append(title('Chưa thể đóng cửa hàng'),el('p','store-catalog-note seller-subheading',shop.name+' • Còn nghĩa vụ cần hoàn tất'),reason,
          row(link('Xem đơn cần xử lý','#quan-ly/don-hang',primary),button('Quay lại hồ sơ shop',()=>render())));
        page.replaceChildren(...Array.from(page.children).slice(0,1),blocked);
        return;
      }
      if(action==='close'){location.hash=sellerShopProfile+'?close=done';return;}
      await render();
      tell(({open:'Cửa hàng đã mở lại.',freeze:'Cửa hàng đã tạm khóa.',close:'Cửa hàng đã đóng.'})[action]);
    }
  }));
}
function adminRegistration(page,seller,created) {
  if(seller&&created&&history.state?.createdSeller===created){
    sellerResult(page,'Đã tạo Seller và cửa hàng',created+' đang chờ duyệt. Ví demo có số dư ban đầu 0.',
      link('Về danh sách cửa hàng',adminShops,primary));
    return;
  }
  managementHeading(page,seller?'Tạo Seller và cửa hàng':'Tạo tài khoản Người mua / Người bán');
  page.append(el('p','rating-notice','Mỗi tài khoản có một ví mới số dư 0. Seller cần được duyệt trước khi bán.'));
  const password=field('password','Mật khẩu khởi tạo','password');
  password.querySelector('input').autocomplete='new-password';
  const type=selectField('type','Loại tài khoản',[['customer','Người mua'],['seller','Người bán']]);
  type.querySelector('select').value=seller?'seller':'customer';
  const fields=[field('fullName','Họ tên'),field('email','Email','email'),field('phone','Điện thoại','tel'),type,password];
  const storeFields=[field('name','Tên cửa hàng'),field('address','Địa chỉ lấy hàng'),field('province','Tỉnh/thành'),field('category','Ngành hàng'),
    field('description','Mô tả cửa hàng'),field('shopPhone','Điện thoại cửa hàng','tel')];
  function toggle(){
    const isSeller=type.querySelector('select').value==='seller';
    for(const wrapper of storeFields){
      wrapper.hidden=!isSeller;
      wrapper.querySelector('input').disabled=!isSeller;
    }
  }
  type.onchange=toggle;
  toggle();
  page.append(managementForm([...fields,...storeFields],seller?'Tạo Seller và cửa hàng':'Tạo tài khoản',async values=>{
    const isSeller=values.type==='seller';
    const {fullName,email,password,phone}=values, input={fullName,email,password,phone};
    await api(isSeller?'shop/admin/sellers':'shop/admin/customers','POST',
      isSeller?{account:input,name:values.name,address:values.address,phone:values.shopPhone,province:values.province,
        category:values.category,description:values.description}:input);
    if(isSeller){
      history.pushState({createdSeller:values.name},'','#quan-ly/tao-tai-khoan?'+new URLSearchParams({role:'seller',created:values.name}));
      await render();
      return;
    }
    location.hash=adminAccounts;
    tell('Đã tạo tài khoản người mua.');
  },[link('Về danh sách',seller?adminShops:adminAccounts)]));
}
