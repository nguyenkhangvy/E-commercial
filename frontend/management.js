function uploadPhoto(path,label,previewUrl='',productPhoto=false,back) {
  const form=el('form','live-form'), file=field('file',label,'file'), input=file.querySelector('input');
  input.accept='image/png,image/jpeg';
  const preview=picture(previewUrl,'thumb'),save=el('button',primary,'Lưu ảnh');
  save.type='submit';
  const status=el('p','store-catalog-note','Chọn ảnh PNG hoặc JPEG tối đa 5 MB.');
  status.setAttribute('aria-live','polite');
  const failure=el('section','upload-failure');
  failure.hidden=true;
  const failureMessage=el('p','application-revision');
  failureMessage.setAttribute('role','alert');
  failure.append(title('Ảnh chưa được tải lên'),failureMessage,
    row(button('Chọn ảnh khác',()=>input.click(),primary),button('Quay lại sản phẩm',()=>{
      if(back)location.hash=back;
    })));
  function showFailure(message){
    status.textContent=message;
    if(productPhoto){
      failureMessage.textContent=message+' Thông tin đang nhập vẫn được giữ.';
      failure.hidden=false;
      failure.querySelector('h1').tabIndex=-1;
      window.scrollTo(0,0);
      failure.querySelector('h1').focus();
    }
  }
  let previewBlob='';
  input.onchange=()=>{
    if(previewBlob)URL.revokeObjectURL(previewBlob);
    const f=input.files[0];if(!f)return;
    if(!['image/jpeg','image/png'].includes(f.type)||f.size>5000000){
      input.value='';
      preview.hidden=!previewUrl;
      if(previewUrl) preview.src=previewUrl;
      showFailure('Ảnh không hợp lệ. Chọn ảnh PNG hoặc JPEG tối đa 5 MB.');
      return;
    }
    failure.hidden=true;
    status.textContent=f.name+' · '+Math.ceil(f.size/1024)+' KB';
    previewBlob=URL.createObjectURL(f);preview.src=previewBlob;preview.hidden=false;
    preview.onload=()=>{URL.revokeObjectURL(previewBlob);previewBlob='';};
  };
  form.append(preview,file,status,save,failure);
  form.onsubmit=async e=>{
    e.preventDefault();if(save.disabled)return;save.disabled=true;
    try{const result=await fetch('api/shop/'+path,{method:'POST',headers:{'X-UniGear-Action':'upload'},body:new FormData(form)});
      if(!result.ok)throw Error('Chưa lưu được ảnh. Vui lòng kiểm tra kích thước và định dạng.');
      tell('Đã lưu ảnh.');if(back)location.hash=back;else await render();
    }catch(ex){showFailure(ex.message);}finally{save.disabled=false;}
  };return form;
}
function productVariantImage(productName,variant,thumbnail){
  const image=variant?.imageUrl||variant?.image_url;
  if(image)return image;
  if(productName==='Chuột Uni M1'){
    const color=variant?.name.split(' / ')[0];
    const artwork=({'Đen':'mouse-detail','Trắng':'mouse-white','Đỏ':'mouse-red','Xanh':'mouse-blue'})[color];
    if(artwork)return 'assets/figma/'+artwork+'.svg';
  }
  return thumbnail;
}
function productOptionPicker(variants,onSelect){
  const parts=variants.map(variant=>({id:String(variant.variantId),options:variant.name.split(' / ')}));
  if(parts.length<2||parts.some(part=>part.options.length!==2||part.options.some(option=>!option)))return null;
  const element=el('div','product-options');
  function update(id){
    const selected=parts.find(part=>part.id===String(id));
    if(!selected)return;
    const [color,connector]=selected.options;
    element.replaceChildren();
    for(const [index,label,active] of [[0,'Màu',color],[1,'Đầu kết nối',connector]]){
      const group=el('div','product-option-group'),choices=el('div','product-option-buttons');
      group.setAttribute('role','group');
      group.setAttribute('aria-label',label);
      group.append(el('strong','',label+': '+active),choices);
      for(const choice of new Set(parts.map(part=>part.options[index]))){
        const compatible=parts.find(part=>part.options[index]===choice&&part.options[1-index]===selected.options[1-index]);
        const option=button(choice,()=>{
          if(choice===active)return;
          onSelect(compatible.id);
          element.children[index].querySelector('[aria-pressed="true"]').focus();
        });
        option.disabled=!compatible;
        if(!compatible)option.title='Không có tổ hợp '+(index===0?choice+' / '+connector:color+' / '+choice);
        option.setAttribute('aria-pressed',String(choice===active));
        choices.append(option);
      }
      element.append(group);
    }
  }
  return {element,update};
}
function productVisibilityButton(page,product) {
  const seller=role()==='seller';
  const label=seller?'Xóa mềm sản phẩm':'Ngừng hiển thị';
  return button(label,()=>confirmRemoval(page,{
    title:seller?'Xóa mềm sản phẩm '+product.name+'?':'Vô hiệu hóa sản phẩm?',
    detail:product.name,
    warning:seller?'Sản phẩm sẽ ngừng hiển thị. Đơn hàng cũ vẫn giữ thông tin sản phẩm đã mua.':null,
    confirmLabel:seller?'Xác nhận xóa mềm':label,cancelLabel:seller?'Giữ sản phẩm':'Quay lại',
    remove:async()=>{
      await api('shop/management/products/'+product.product_id+'/visibility','PUT',{action:'hide'});
      if(seller)location.hash='#quan-ly/luu-tru';
      else if(location.hash==='#quan-ly/san-pham')await render();
      else location.hash='quan-ly/san-pham';
      tell(seller?'Đã xóa mềm sản phẩm.':'Đã vô hiệu hóa sản phẩm.');
    }
  }));
}
async function categorySettings(page,query){
  const cats=await api('shop/admin/categories'), id=query.get('category');
  const selected=cats.find(c=>String(c.category_id)===id);
  const home='#quan-ly/danh-muc', back=link('Về danh sách',home);
  if(id&&!selected){page.append(title('Không tìm thấy danh mục'),back);return;}
  if(!selected&&!query.has('new')){
    managementHeading(page,'Quản lý danh mục');
    page.append(managementTable(cats,[
      ['Danh mục',c=>c.name],['Trạng thái',c=>c.active?'Hoạt động':'Đã vô hiệu hóa'],
      ['Thao tác',c=>link('Sửa',home+'?category='+c.category_id,'design-action seller-table-action')]
    ],[],null,false),sellerActions(link('Thêm danh mục',home+'?new=1',primary)));
    return;
  }
  managementHeading(page,'Thêm / sửa danh mục');
  page.append(el('p','rating-notice','Vô hiệu hóa danh mục giữ nguyên lịch sử sản phẩm và đơn hàng.'));
  const path='shop/admin/categories'+(selected?'/'+selected.category_id:'');
  const controls=[back],fields=[field('name','Tên','text',selected?.name||'')];
  if(selected){
    fields.push(readOnlyField('status','Trạng thái',selected.active?'Hoạt động':'Đã vô hiệu hóa'));
    const status=selected.active?'Vô hiệu hóa':'Kích hoạt';
    const update=async action=>{await api(path+'/status','PUT',{action});location.hash=home;};
    controls.unshift(button(status,()=>selected.active?confirmRemoval(page,{
      title:'Vô hiệu hóa danh mục?',detail:selected.name,confirmLabel:status,cancelLabel:'Quay lại',
      remove:()=>update('disable')
    }):update('enable')));
  }
  page.append(managementForm(fields,'Lưu danh mục',async input=>{
    await api(path,selected?'PUT':'POST',{name:input.name});
    location.hash=home;
    tell('Đã lưu danh mục.');
  },controls));
}
async function accountSettings(page,view) {
  if(view==='photo'){
    const panel=card();
    const upload=uploadPhoto('photo','Chọn tệp ảnh','api/shop/photo');
    panel.addEventListener('dragover',event=>event.preventDefault());
    panel.addEventListener('drop',event=>{
      event.preventDefault();
      if(!event.dataTransfer.files.length)return;
      const input=upload.querySelector('input[type=file]');
      const files=new DataTransfer();files.items.add(event.dataTransfer.files[0]);
      input.files=files.files;
      input.dispatchEvent(new Event('change',{bubbles:true}));
    });
    panel.append(el('h2','','Kéo thả hoặc chọn ảnh'),upload);
    page.append(title('Tải ảnh đại diện'),el('p','store-catalog-note','Hồ sơ • Xem trước ảnh trước khi lưu'),
      panel,link('Về hồ sơ','#tai-khoan'));
    return;
  }
  const a=await api('sessions');page.append(title('Hồ sơ của tôi'),el('p','store-catalog-note','Tài khoản '+a.email+' • '+a.role+' cố định'));
  const profile=card(),security=el('section','profile-security'),current=field('current','Mật khẩu hiện tại','password'),pass=field('password','Mật khẩu mới','password');
  pass.querySelector('input').minLength=8;pass.querySelector('input').autocomplete='new-password';
  const email=field('email','Email','email',a.email), userRole=field('role','Vai trò • chỉ đọc','text',a.role);
  for(const field of [email,userRole]) field.querySelector('input').disabled=true;
  const fields=[field('name','Họ và tên','text',a.name),field('phone','Số điện thoại','tel',a.phone||''),email,userRole];
  const profileForm=submitForm(fields,'Lưu thay đổi',async d=>{
    await api('shop/profile','PUT',d);
    account=await api('sessions');
    history.pushState({savedProfile:account.id},'','#ho-so-da-luu');
    await render();
  });
  const info=el('div','registration-grid');
  info.append(...fields);profileForm.prepend(info);
  profile.append(el('h2','','Thông tin'),profileForm);
  const photo=card();
  photo.append(el('h2','','Ảnh đại diện'),picture('api/shop/photo','thumb','Ảnh đại diện hiện tại'),link('Tải ảnh đại diện','#tai-khoan?view=photo'));
  const changePassword=submitForm([current,pass],'Lưu mật khẩu',async d=>{await api('shop/password','PUT',d);tell('Đã đổi mật khẩu.');await render();});
  const securityFields=el('div','registration-grid');
  securityFields.append(current,pass);changePassword.prepend(securityFields);
  security.append(el('h2','','Đổi mật khẩu'),changePassword);
  profile.append(security);
  page.append(profile,photo);
  if(role()==='customer')page.append(link('Sổ địa chỉ','#dia-chi'));else page.append(link('Không gian quản lý','#quan-ly'));
  page.append(link('Tin nhắn','#tin-nhan'),button('Đăng xuất',async()=>{await api('sessions','DELETE');account=null;nextAfterLogin='';redirect('#bat-dau');}));
}
function groupRegistrationFields(form,fields) {
  const group=el('fieldset','registration-fields');
  const grid=el('div','registration-grid');
  grid.append(...fields);
  group.append(el('legend','','Thông tin'),grid);
  form.prepend(group);
}

function recovery(page,reset,code,requestedRole) {
  const loginRole=['seller','admin'].includes(requestedRole)?requestedRole:'customer';
  const loginRoute='#dang-nhap/'+loginRole;
  page.className='live-registration auth-paper password-recovery';
  const panel=el('section','registration-panel');
  panel.append(el('h2','',reset?'Đặt lại mật khẩu':'Khôi phục mật khẩu'),
    el('p','auth-description',reset?'Liên kết dùng một lần và có thời hạn.':'Nhận liên kết đặt lại mật khẩu qua email đã đăng ký'));
  const fields=[];
  if(reset){
    if(!code) fields.push(field('code','Mã khôi phục trong email'));
    for(const [key,label] of [['password','Mật khẩu mới'],['confirmation','Xác nhận mật khẩu']]){
      const input=field(key,label,'password');
      input.querySelector('input').autocomplete='new-password';
      input.querySelector('input').minLength=8;
      fields.push(input);
    }
  }else{
    panel.append(el('p','auth-role-notice','Nếu email tồn tại, hướng dẫn khôi phục sẽ được gửi. Không tiết lộ tài khoản có tồn tại hay không.'));
    const email=field('email','Email','email');
    const input=email.querySelector('input');
    input.autocomplete='email';
    fields.push(email);
  }
  const form=submitForm(fields,reset?'Lưu và đăng nhập lại':'Gửi hướng dẫn',async data=>{
    if(reset){
      if(data.password!==data.confirmation) throw Error('Mật khẩu xác nhận không khớp.');
      await api('shop/reset','POST',{code:code||data.code,password:data.password});
      tell('Đã đổi mật khẩu.');
      redirect(loginRoute);
    }else{
      await api('shop/recovery','POST',{email:data.email});
      tell('Nếu email đã đăng ký, UniGear sẽ gửi mã khôi phục.');
      location.hash='dat-lai-mat-khau'+(loginRole==='customer'?'':'?role='+loginRole);
    }
  });
  groupRegistrationFields(form,fields);
  if(!reset||!code) form.append(link(reset?'Quay lại đăng nhập':'Quay lại',loginRoute));
  panel.append(form);
  page.append(panel);
}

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
async function mailPreviews(page,shop) {
  const list=await api('shop/admin/mail-templates');
  managementHeading(page,'Email thông báo · Bản xem trước',shop?shop.name+' • Mẫu email duyệt shop':'Mẫu email');
  for(const m of (shop?list.slice(0,1):list)){
    const c=card();
    c.append(el('h2','',m.subject),el('p','',m.body));
    page.append(c);
  }
}

function appendStoreApplicationInfo(panel,shop){
  for(const [key,label] of [['description','Mô tả'],['commitment','Cam kết'],['province','Tỉnh/thành'],['category','Ngành hàng']]){
    if(shop[key]) panel.append(el('p','',label+': '+shop[key]));
  }
}
async function sellerApplicationPage(page){
  if(role()!=='seller'){redirect('#quan-ly');return;}
  const {shops}=await api('shop/workspace');
  const shop=shops[0];
  if(!shop||shop.status==='ACTIVE'||shop.restriction){redirect('#quan-ly');return;}
  const revise=shop.status==='SUSPENDED';
  page.className='live-registration auth-paper';
  const panel=el('section','registration-panel');
  panel.append(el('h2','',revise?'Hồ sơ cần bổ sung':'Hồ sơ đang chờ duyệt'),
    el('p','auth-description','Yêu cầu SHOP-'+String(shop.store_id).padStart(4,'0')+
      (revise?' • REJECTED':shop.submitted_at?' • Đã gửi '+date(shop.submitted_at):'')),
    el('p',revise?'auth-role-notice application-revision':'auth-role-notice',
      revise?'Lý do của Admin: '+(shop.review_reason||'Vui lòng cập nhật thông tin cửa hàng.'):
        'PENDING_APPROVAL • Admin đang xem xét hồ sơ.'));
  const signOut=button('Đăng xuất',async()=>{
    await api('sessions','DELETE');account=null;nextAfterLogin=null;redirect('#bat-dau');
  });
  if(revise){
    const notes=field('description','Mô tả bổ sung','text',shop.description||'');
    notes.querySelector('input').maxLength=1000;
    notes.querySelector('input').required=false;
    const fixedRole=field('role','Vai trò','text','SELLER • Không thay đổi');
    fixedRole.querySelector('input').readOnly=true;
    const fields=[field('name','Tên shop','text',shop.name),field('address','Địa chỉ shop','text',shop.store_address),
      notes,fixedRole];
    const form=submitForm(fields,'Gửi lại hồ sơ',async data=>{
      const {name,address,description}=data;
      await api('shop/store-profile','PUT',{name,address,description,phone:shop.phone});
      await render();
    });
    groupRegistrationFields(form,fields);
    form.append(signOut);
    panel.append(form);
  }else{
    const details=el('section','registration-fields');
    details.append(el('h3','',shop.name),el('p','store-catalog-note',[account.name,account.email].filter(Boolean).join(' • ')),
      el('p','store-catalog-note',shop.store_address));
    appendStoreApplicationInfo(details,shop);
    details.append(row(button('Kiểm tra trạng thái',async()=>{
      const {shops}=await api('shop/workspace');
      const current=shops.find(item=>item.store_id===shop.store_id);
      if(current?.status==='PENDING'&&!current.restriction){
        tell('Hồ sơ vẫn đang chờ Admin duyệt.');
        return;
      }
      await render();
    }),signOut));
    panel.append(details);
  }
  page.append(panel);
}

const sellerProducts = '#quan-ly/san-pham';
const sellerOrders = '#quan-ly/don-hang';
const sellerShopProfile = '#quan-ly/ho-so';
const sellerProfile = '#quan-ly/ho-so-ca-nhan';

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

function sellerProductUrl(id, params={}) {
  return sellerProducts+'?'+new URLSearchParams({product:id,...params});
}

async function sellerProductsPage(page,data,query) {
  const id=query.get('product');
  if(id){
    await sellerProductDetail(page,data,id,query);
    return;
  }
  if(query.has('submitted')){
    const created=query.get('submitted');
    const controls=[link('Danh sách sản phẩm',sellerProducts,primary)];
    if(data.products.some(p=>String(p.product_id)===created)){
      controls.push(link('Sửa hồ sơ sản phẩm',sellerProductUrl(created,{detail:1})));
    }
    sellerResult(page,'Đã gửi sản phẩm duyệt','PENDING_REVIEW • Quản trị viên sẽ kiểm tra trước khi sản phẩm được công khai.',...controls);
    return;
  }
  if((query.get('new')==='1'||query.get('create')==='1')&&data.shops.some(s=>s.status==='ACTIVE')){
    sellerHeading(page,'Thêm sản phẩm',data.shops.find(shop=>shop.status==='ACTIVE')?.name||'Cửa hàng');
    const general=card(), first=card(), categories=await api('categories');
    const draftKey='unigear-product-draft:'+account.id;
    let draft={};
    try{draft=JSON.parse(localStorage.getItem(draftKey)||'{}')||{};}catch{}
    const name=field('name','Tên sản phẩm','text',draft.name||'');
    name.querySelector('input').placeholder='Tên sản phẩm mới';
    const category=selectField('categoryId','Danh mục',[['','Chọn danh mục'],...categories.map(c=>[c.categoryId,c.categoryName])]);
    category.querySelector('select').value=draft.categoryId||'';
    const description=field('description','Mô tả','text',draft.description||'');
    description.querySelector('input').required=false;
    description.querySelector('input').placeholder='Mô tả sản phẩm';
    const fields=[field('color','Màu','text',draft.color||''),field('connector','Đầu kết nối','text',draft.connector||''),
      field('price','Giá bán (đ)','number',draft.price||''),field('stock','Tồn kho','number',draft.stock??''),
      readOnlyField('status','Trạng thái','Nháp')];
    const file=el('input');
    file.type='file';
    file.accept='image/png,image/jpeg';
    file.hidden=true;
    const fileStatus=el('p','store-catalog-note');
    fileStatus.setAttribute('role','status');
    file.addEventListener('change',()=>{
      const chosen=file.files[0];
      if(!chosen)return;
      if(!['image/png','image/jpeg'].includes(chosen.type)||chosen.size>5000000){
        file.value='';
        fileStatus.textContent='Chọn ảnh PNG hoặc JPEG tối đa 5 MB.';
        return;
      }
      fileStatus.textContent=chosen.name;
    });
    const form=submitForm([],'Gửi Admin duyệt',async input=>{
      const {color,connector,name,categoryId,description,price,stock}=input;
      if(!color.trim()||!connector.trim())throw Error('Vui lòng nhập màu và đầu kết nối.');
      const listing={name,categoryId,description,price,stock,variant:color.trim()+' / '+connector.trim()};
      let payload=listing;
      if(file.files[0]){
        payload=new FormData();
        payload.append('listing',new Blob([JSON.stringify(listing)],{type:'application/json'}));
        payload.append('file',file.files[0]);
      }
      const result=await api('shop/products','POST',payload);
      try{localStorage.removeItem(draftKey);}catch{}
      let createdId=result?.id;
      if(!createdId){
        const existing=new Set(data.products.map(p=>String(p.product_id)));
        const updated=await api('shop/workspace').catch(()=>null);
        const candidates=updated?.products.filter(p=>!existing.has(String(p.product_id))&&p.name===input.name.trim())||[];
        if(candidates.length===1)createdId=candidates[0].product_id;
      }
      location.hash=sellerProducts+'?submitted='+encodeURIComponent(createdId||'1-sent');
    });
    const generalGrid=el('div','registration-grid'), firstGrid=el('div','registration-grid');
    generalGrid.append(name,category,description);
    firstGrid.append(...fields);
    general.append(el('h2','','Thông tin chung'),generalGrid);
    const choosePhoto=el('button','design-action','Tải ảnh sản phẩm / loại');
    choosePhoto.type='button';
    choosePhoto.onclick=()=>file.click();
    first.append(el('h2','','Loại đầu tiên'),firstGrid,file,sellerActions(choosePhoto),fileStatus);
    const submit=form.querySelector('button[type=submit]');
    const status=el('p','receipt-notice');
    status.hidden=true;
    status.setAttribute('role','status');
    const save=button('Lưu nháp',()=>{
      const values=Object.fromEntries(new FormData(form));
      delete values.status;
      localStorage.setItem(draftKey,JSON.stringify(values));
      status.textContent='Đã lưu nháp trên trình duyệt này.';
      status.hidden=false;
    });
    form.prepend(general,first);
    form.append(sellerActions(save,submit,link('Hủy',sellerProducts)),status);
    page.append(form);
    return;
  }
  sellerHeading(page,'Quản lý sản phẩm','UniGear • DEMO_VND');
  const metrics=data.products.some(p=>p.status==='APPROVED')
    ? await api('shop/metrics').catch(()=>[]) : [];
  const ratings=new Map(metrics.map(entry=>[String(entry.product_id),entry]));
  const products=data.products.map(p=>({...p,
    visibility:p.status==='HIDDEN'?'Đã ẩn':p.status==='APPROVED'?'Đang bán':'Chưa công khai',
    deletion:p.status==='HIDDEN'?'Đã xóa':'Chưa xóa'
  }));
  const list=managementTable(products,[
    ['Sản phẩm',p=>p.name],['Danh mục',p=>p.category_name],
    ['Trạng thái',p=>labels[p.status]||p.status],['Số loại',p=>p.variant_count],
    ['Thao tác',p=>p.status==='HIDDEN'?link('Xem dữ liệu đã xóa','#quan-ly/luu-tru'):link('Sửa',sellerProductUrl(p.product_id,{detail:1}))],
    ['Điểm sao',p=>{
      const entry=ratings.get(String(p.product_id));
      if(p.status==='HIDDEN')return '—';
      if(!(entry?.ratings>0))return '—';
      const label='★ '+Number(entry.stars).toLocaleString('vi-VN',{minimumFractionDigits:1,maximumFractionDigits:1});
      return link(label,'#quan-ly/diem-sao?product='+p.product_id,'design-action');
    }]
  ],[['category_name','Danh mục'],['status','Trạng thái duyệt'],['visibility','Hiển thị'],['deletion','Đã xóa mềm']],null,true,{
    placeholder:'Tên, danh mục, mã sản phẩm',
    ...(products.some(p=>p.created_at)?{dateKey:'created_at',datePosition:3,dateLabels:['Ngày tạo từ','Ngày tạo đến']}:{}),
    sorts:[['recent','Mã sản phẩm giảm'],['name','Tên tăng dần']],
    sort:(a,b,key)=>key==='name'?a.name.localeCompare(b.name,'vi'):b.product_id-a.product_id
  });
  list.classList.add('seller-product-list');
  if(data.shops.some(shop=>shop.restriction==='close')){
    const notice=el('p','rating-notice seller-shop-warning','Cửa hàng đang đóng. Liên hệ Admin để mở lại và tiếp tục đăng bán.');
    page.append(notice);
  }
  page.append(list);
  const actions=sellerActions();
  if(data.shops.some(s=>s.status==='ACTIVE'))actions.append(link('Thêm sản phẩm',sellerProducts+'?new=1',primary));
  actions.append(link('Xem sản phẩm đã xóa','#quan-ly/luu-tru'));
  page.append(actions);
}

async function sellerProductDetail(page,data,id,query) {
  const path='shop/management/products/'+encodeURIComponent(id);
  const detail=await api(path),product=detail.product;
  const available=detail.variants.filter(v=>!v.deleted_at);
  const selected=available.find(v=>[String(v.variant_id),v.name.replaceAll(' / ',' • ')].includes(query.get('variant')))||available[0];
  const detailUrl=sellerProductUrl(id,{detail:1,...(selected?{variant:selected.variant_id}:{})});
  if(query.has('submitted')){
    sellerResult(page,'Đã gửi sản phẩm duyệt','PENDING_REVIEW • Quản trị viên sẽ kiểm tra trước khi sản phẩm được công khai.',
      link('Danh sách sản phẩm',sellerProducts,primary),link('Sửa hồ sơ sản phẩm',detailUrl));
    return;
  }
  const result=query.get('result');
  if(['saved','added','paused'].includes(result)&&history.state?.sellerVariantResult===location.hash){
    const back=link('Về danh sách sản phẩm',sellerProducts,result==='saved'?'design-action':primary);
    const variant=result==='added'?available.find(v=>String(v.variant_id)===query.get('variant')):null;
    if(result==='saved')sellerResult(page,'Đã lưu loại đang chọn','Giá và tồn kho của loại vừa chọn đã được lưu.',
      link('Tiếp tục chỉnh sản phẩm',detailUrl,primary),back);
    if(result==='added')sellerResult(page,'Đã thêm loại mới',variant
      ?variant.name+' • Giá '+currency(variant.price)+' • Tồn kho: '+variant.stock
      :'Đã thêm phân loại vào '+product.name+'.',back);
    if(result==='paused')sellerResult(page,'Đã ngừng bán loại được chọn','Phân loại vừa chọn đã ngừng nhận lượt mua mới. Lịch sử đơn hàng vẫn được lưu.',back);
    return;
  }
  function showVariantResult(result,variant){
    const hash=sellerProductUrl(id,{detail:1,...(variant?{variant}:{}),result});
    history.pushState({sellerVariantResult:hash},'',hash);
    return render();
  }
  if(query.get('view')==='photo'){
    sellerUploadPage(page,'management/products/'+encodeURIComponent(id)+'/photo',detailUrl,product.thumbnail_url);
    return;
  }
  sellerHeading(page,'Chi tiết sản phẩm',[data.shops[0]?.name,'Sản phẩm',product.name,query.has('add')?'Thêm loại mới':''].filter(Boolean).join(' › '));
  if(query.has('add')){
    const intro=card(),editor=card();
    intro.append(el('h2','',product.name),el('p','','Thêm một tổ hợp màu và đầu kết nối vào sản phẩm này.'));
    const fields=[field('color','Màu'),field('connector','Đầu kết nối'),field('price','Giá bán (đ)','number'),field('stock','Tồn kho','number','0')];
    const form=submitForm(fields,'Lưu loại mới',async input=>{
      const color=input.color.trim(),connector=input.connector.trim();
      if(!color||!connector||color.includes(' / ')||connector.includes(' / '))throw Error('Vui lòng nhập một màu và một đầu kết nối.');
      const name=color+' / '+connector;
      if(available.some(v=>v.name.toLocaleLowerCase('vi')===name.toLocaleLowerCase('vi')))throw Error('Tổ hợp này đã tồn tại.');
      await api(path+'/variants','POST',{name,price:input.price,stock:input.stock});
      const updated=await api(path).catch(()=>null);
      const added=updated?.variants.find(v=>!v.deleted_at&&v.name===name);
      await showVariantResult('added',added?.variant_id||name.replaceAll(' / ',' • '));
    });
    editor.append(el('h2','','Loại mới'),sellerFields(form,fields));
    page.append(intro,editor,sellerActions(link('Quay lại sản phẩm',detailUrl)));
    return;
  }
  const reviews=await api(path+'/ratings');
  const {average,count}=sellerRatingStats(reviews);
  const ratingQuery=new URLSearchParams({product:id,...(selected?{variant:selected.variant_id}:{})});
  const ratingAction=sellerActions(link(count?'★ '+average+' ('+count+')':'Điểm sao','#quan-ly/diem-sao?'+ratingQuery));
  ratingAction.classList.add('seller-product-rating');
  page.append(ratingAction);
  const columns=el('div','management-product-columns'),photo=card(),editor=card();
  photo.append(el('h2','','Ảnh của loại đang chọn'),picture(productVariantImage(product.name,selected,product.thumbnail_url),'thumb',product.name),
    el('p','',selected?.name.replaceAll(' / ',' • ')||'Chưa có phân loại'),
    link('Thay ảnh sản phẩm',sellerProductUrl(id,{view:'photo',...(selected?{variant:selected.variant_id}:{})})));
  editor.append(el('h2','',product.name));
  if(selected){
    editor.append(el('p','store-catalog-note','Giá bán'),el('strong','design-price seller-variant-price',currency(selected.price)));
    const changeVariant=key=>{
      const params={detail:1,variant:key,...(query.has('filter')?{filter:1}:{})};
      location.hash=sellerProductUrl(id,params);
    };
    const options=productOptionPicker(available.map(v=>({variantId:v.variant_id,name:v.name})),changeVariant);
    if(options){options.update(selected.variant_id);editor.append(options.element);}
    const selection=el('div','seller-variant-selection');
    selection.append(el('strong','','Đang chỉnh: '+selected.name.replaceAll(' / ',' • ')),el('p','store-catalog-note','Mã loại: '+(selected.sku||selected.variant_id)+' • Tồn kho: '+selected.stock));
    const edit=card();
    const fields=[field('price','Giá bán (đ)','number',selected.price),field('stock','Tồn kho','number',selected.stock),
      readOnlyField('code','Mã loại',selected.sku||selected.variant_id),readOnlyField('status','Trạng thái',product.status==='APPROVED'?'Đang bán':'Chưa công khai')];
    const form=sellerFields(submitForm(fields,'Lưu loại đang chọn',async input=>{
      await api(path+'/variants/'+selected.variant_id,'PUT',{name:selected.name,price:input.price,stock:input.stock});
      await showVariantResult('saved',selected.variant_id);
    }),fields);
    const actions=sellerActions(form.querySelector('button[type=submit]'),button('Ngừng bán loại này',()=>confirmRemoval(page,{
      title:'Ngừng bán loại đang chọn?',detail:product.name+' • '+selected.name.replaceAll(' / ',' • '),
      warning:'Phân loại này sẽ ngừng nhận lượt mua mới. Các đơn hàng đã đặt vẫn giữ thông tin đã lưu.',
      confirmLabel:'Xác nhận vô hiệu hóa',cancelLabel:'Giữ loại',
      remove:async()=>{await api(path+'/variants/'+selected.variant_id,'DELETE');await showVariantResult('paused',selected.variant_id);}
    }),'design-action seller-danger'));
    form.append(actions);
    edit.append(el('h2','','Chỉnh loại đang chọn'),form);
    editor.append(selection,edit);
    if(!options&&available.length>1&&!query.has('filter')){
      const picker=selectField('variant','Chọn loại',available.map(v=>[v.variant_id,v.name]));
      picker.querySelector('select').value=selected.variant_id;
      picker.onchange=event=>changeVariant(event.target.value);
      editor.insertBefore(picker,selection);
    }
  }
  columns.append(photo,editor);
  page.append(columns,sellerActions(link('Thêm loại mới',sellerProductUrl(id,{add:1}),primary),
    link(query.has('filter')?'Thu gọn bộ lọc':'Tìm / lọc các loại',query.has('filter')?detailUrl:detailUrl+'&filter=1'),
    link('Về danh sách sản phẩm',sellerProducts)));
  if(query.has('filter')){
    page.append(managementTable(available,[
      ['Loại',v=>v.name],['Mã loại',v=>v.variant_id],['Giá bán',v=>currency(v.price)],['Tồn kho',v=>v.stock],
      ['Thao tác',v=>link('Chọn loại',sellerProductUrl(id,{detail:1,variant:v.variant_id}))]
    ]));
  }
  const categories=await api('categories');
  const category=selectField('categoryId','Danh mục',categories.map(c=>[c.categoryId,c.categoryName]));
  category.querySelector('select').value=product.category_id;
  const description=field('description','Mô tả','text',product.description||'');
  description.querySelector('input').required=false;
  const general=el('details','live-card');
  const fields=[field('name','Tên sản phẩm','text',product.name),category,description];
  general.append(el('summary','','Sửa thông tin sản phẩm'),sellerFields(submitForm(fields,'Gửi Admin duyệt',async input=>{
    await api(path,'PUT',input);
    location.hash=sellerProductUrl(id,{submitted:1});
  }),fields));
  page.append(general,productVisibilityButton(page,product));
}

function sellerRatingStats(reviews) {
  const count=reviews.length;
  const average=count?(reviews.reduce((sum,r)=>sum+Number(r.rating),0)/count).toLocaleString('vi-VN',{maximumFractionDigits:1}):'—';
  return {count,average};
}

function sellerUploadPage(page,path,back,preview='') {
  sellerHeading(page,'Upload ảnh','Xem trước ảnh trước khi lưu');
  const panel=card();
  const form=uploadPhoto(path,'Chọn ảnh khác',preview,true,back);
  form.classList.add('seller-photo-upload');
  const file=form.querySelector('input[type=file]'), save=form.querySelector('button[type=submit]');
  const prompt=file.closest('label');
  prompt.classList.add('visually-hidden');
  file.tabIndex=-1;
  save.disabled=true;
  file.addEventListener('change',()=>{save.disabled=!file.files.length;});
  const actions=sellerActions(button('Chọn ảnh khác',()=>file.click()),save);
  form.querySelector('.upload-failure').before(actions);
  panel.append(el('h2','','Ảnh đã chọn'),form);
  page.append(panel,sellerActions(link('Quay lại',back)));
}

async function sellerProfilePage(page,query,shop) {
  if(shop?.restriction==='close'&&query.get('close')==='done'){
    sellerHeading(page,'Đã đóng cửa hàng',shop.name+' • Đã ngừng hoạt động');
    page.append(el('p','rating-notice','Cửa hàng đã ngừng bán. Bạn vẫn có thể xem đơn cũ và lịch sử giao dịch.'),
      sellerActions(link('Xem lịch sử ví','#quan-ly/vi'),link('Về hồ sơ Seller',sellerProfile)));
    return;
  }
  const storeProfile=shop!==undefined;
  const back=storeProfile?sellerShopProfile:sellerProfile;
  if(storeProfile&&query.get('preview')==='1'&&shop.status==='ACTIVE'){
    const products=(await api('products')).filter(product=>String(product.storeId)===String(shop.store_id));
    sellerHeading(page,'Xem trước cửa hàng công khai',shop.name+' • Bản xem trước cho Seller');
    const summary=card(), catalog=card(), list=el('ul','seller-public-preview-products');
    summary.append(el('h2','',shop.name),el('p','',[shop.description,shop.store_address].filter(Boolean).join(' • ')));
    for(const product of products)list.append(el('li','',product.name+' • '+currency(product.minPrice)));
    catalog.append(el('h2','','Sản phẩm hiển thị'),products.length?list:el('p','','Chưa có sản phẩm công khai.'));
    page.append(summary,catalog,sellerActions(link('Về hồ sơ shop',back,primary),link('Quản lý sản phẩm',sellerProducts)));
    return;
  }
  if(query.has('saved')){
    sellerResult(page,'Đã lưu thay đổi','Thông tin của bạn đã được cập nhật.',
      link('Về tổng quan','#quan-ly',primary),link('Hồ sơ shop',sellerShopProfile));
    return;
  }
  if(!storeProfile&&query.get('view')==='photo'){
    sellerUploadPage(page,'photo',back,'api/shop/photo');
    return;
  }
  const panel=card(), a=await api('sessions');
  sellerHeading(page,storeProfile?'Hồ sơ cửa hàng':'Hồ sơ Seller',storeProfile?'UniGear • DEMO_VND':'Vai trò SELLER cố định • Một tài khoản / một shop');
  const fields=storeProfile?[
    field('name','Tên shop','text',shop.name),field('description','Mô tả','text',shop.description||''),
    field('address','Địa chỉ','text',shop.store_address),field('phone','Điện thoại','tel',shop.phone||''),
    readOnlyField('approval','Trạng thái duyệt • chỉ đọc',shop.status==='ACTIVE'?'APPROVED':shopStatus(shop)),readOnlyField('owner','Chủ sở hữu • chỉ đọc',a.email),
    readOnlyField('province','Tỉnh/thành',shop.province),readOnlyField('category','Ngành hàng',shop.category)
  ]:[
    field('name','Họ tên','text',a.name),field('phone','Điện thoại','tel',a.phone||''),
    readOnlyField('email','Email',a.email),readOnlyField('role','Vai trò • chỉ đọc',a.role),
    field('current','Mật khẩu hiện tại','password'),field('password','Mật khẩu mới','password')
  ];
  if(storeProfile)fields[1].querySelector('input').required=false;
  else{
    fields[4].querySelector('input').required=false;
    const password=fields[5].querySelector('input');
    Object.assign(password,{required:false,minLength:8,placeholder:'Để trống nếu không đổi',autocomplete:'new-password'});
  }
  if(shop?.restriction)for(const wrapper of fields)wrapper.querySelector('input').readOnly=true;
  const form=sellerFields(submitForm(fields,'Lưu hồ sơ',async input=>{
    if(storeProfile){
      const {name,description,address,phone}=input;
      await api('shop/store-profile','PUT',{name,description,address,phone});
    }else{
      if(input.password){
        if(!input.current)throw Error('Nhập mật khẩu hiện tại để đổi mật khẩu.');
        await api('shop/password','PUT',{current:input.current,password:input.password});
      }
      await api('shop/profile','PUT',{name:input.name,phone:input.phone});
      account=await api('sessions');
    }
    location.hash=back+'?saved=1';
  }),fields);
  const save=form.querySelector('button[type=submit]');
  save.setAttribute('form','seller-profile-form');
  form.id='seller-profile-form';
  if(shop?.restriction)save.disabled=true;
  panel.append(el('h2','','Thông tin'),form);
  page.append(panel);
  const actions=sellerActions(save);
  actions.classList.add('seller-profile-actions');
  if(storeProfile){
    const photos=card();
    photos.append(el('h2','','Logo / ảnh bìa'),el('p','','Ảnh cửa hàng chưa được hỗ trợ trong bản này.'));
    page.append(photos);
    if(shop.status==='ACTIVE')actions.append(link('Xem cửa hàng công khai',back+'?preview=1'));
    page.append(actions);
    if(shop.status==='ACTIVE'&&!shop.restriction)page.append(sellerActions(shopAvailabilityButton(page,shop,'close')));
  }else{
    actions.append(link('Ảnh đại diện',back+'?view=photo'));
    page.append(actions);
  }
}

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

function adminAccountPage(page,data,query){
  const user=data.accounts.find(a=>String(a.user_id)===(query.get('id')||query.get('account'))||a.email===query.get('account'));
  const inactive=query.get('inactive')==='1';
  const url=user?'#quan-ly/chi-tiet-tai-khoan?id='+user.user_id:adminAccounts;
  if(user){
    const shop=data.shops.find(s=>String(s.owner_id)===String(user.user_id));
    const statusPath='shop/accounts/'+user.user_id+'/status';
    const canDisable=String(user.user_id)!==String(account.id)&&user.status==='ACTIVE';
    if(query.has('disable')&&canDisable){
      managementHeading(page,'Vô hiệu hóa tài khoản '+user.full_name);
      page.append(el('p','rating-notice','Vô hiệu hóa quyền truy cập của tài khoản. Lịch sử đơn và giao dịch được giữ nguyên.'),
        managementForm([readOnlyField('target','Đối tượng',accountCode(user.user_id)+' • '+user.full_name+' • '+user.code)],
          'Xác nhận và ghi audit',async()=>{
            await api(statusPath,'PUT',{action:'disable'});
            location.hash=adminAccounts+'?inactive=1';
            tell('Đã vô hiệu hóa tài khoản.');
          },[link('Hủy',url)]));
      return;
    }
    const fields=[
      readOnlyField('name','Họ tên',user.full_name),readOnlyField('email','Email',user.email),
      readOnlyField('phone','Điện thoại',user.phone),readOnlyField('role','Vai trò • chỉ đọc',user.code),
      ...(user.code==='SELLER'?[readOnlyField('shop','Cửa hàng • chỉ đọc',shop?.name||'Chưa có cửa hàng')]:[]),
      readOnlyField('status','Trạng thái',user.status),
      ...(user.code==='SELLER'?[readOnlyField('wallet','Ví','DEMO_VND')]:[])
    ];
    managementHeading(page,'Chi tiết tài khoản '+({CUSTOMER:'Customer',SELLER:'Seller',ADMIN:'Admin'})[user.code],
      accountCode(user.user_id)+' • Vai trò cố định từ khi tạo');
    if(user.code==='CUSTOMER')page.append(el('p','rating-notice','Vô hiệu hóa tài khoản sẽ giữ lại lịch sử đơn hàng và giao dịch.'));
    const info=card(),grid=el('div','registration-grid live-form');
    grid.append(...fields);
    info.append(el('h2','','Thông tin'),grid);
    const actions=sellerActions(link('Về danh sách',adminAccounts));
    if(canDisable)actions.prepend(link('Vô hiệu hóa',url+'&disable=1','design-action seller-danger'));
    if(['CUSTOMER','SELLER'].includes(user.code))actions.append(link('Xem ví',adminWallet+'?wallet='+user.user_id));
    if(shop)actions.append(link('Xem shop','#quan-ly/chi-tiet-cua-hang?id='+shop.store_id));
    page.append(info,actions);
    if(user.code==='ADMIN')page.append(el('p','rating-notice','Tài khoản quản trị sàn không có ví demo.'));
    return;
  }
  if(query.has('id')||query.has('account')){
    page.append(title('Không tìm thấy tài khoản'),link('Về danh sách',adminAccounts));return;
  }
  managementHeading(page,inactive?'Tài khoản đã vô hiệu hóa':'Quản lý tài khoản');
  const rows=data.accounts.filter(a=>inactive?a.status==='DISABLED':a.status!=='DISABLED')
    .map(a=>({...a,reference:accountCode(a.user_id)}));
  const showDates=!inactive&&rows.some(a=>a.created_at);
  const list=managementTable(rows,[
    ['Tài khoản',a=>a.full_name+' • '+a.email],['Vai trò',a=>a.code],['Trạng thái',a=>a.status],
    ...(showDates?[['Ngày tạo',a=>a.created_at?new Date(a.created_at).toLocaleDateString('vi-VN'):'—']]:[]),
    ['Thao tác',a=>inactive?button('Khôi phục',async()=>{
      await api('shop/accounts/'+a.user_id+'/status','PUT',{action:'enable'});
      location.hash=adminAccounts;
      tell('Đã khôi phục tài khoản.');
    }):link('Chi tiết','#quan-ly/chi-tiet-tai-khoan?id='+a.user_id,'design-action seller-table-action')]
  ],inactive?[]:[['code','Vai trò'],['status','Trạng thái']],null,!inactive,inactive?undefined:{
    feedback:true,placeholder:'Tên, email, số điện thoại, mã tài khoản',
    ...(showDates?{dateKey:'created_at',datePosition:2,dateLabels:['Ngày tạo từ','Ngày tạo đến']}:{}),
    sorts:[['recent',showDates?'Ngày tạo giảm → Tên tăng':'Mã tài khoản giảm'],['name','Tên tăng dần']],
    sort:(a,b,key)=>key==='name'?a.full_name.localeCompare(b.full_name,'vi'):
      showDates?(new Date(b.created_at)-new Date(a.created_at)||a.full_name.localeCompare(b.full_name,'vi')):b.user_id-a.user_id
  });
  list.classList.add('admin-account-list');
  page.append(list);
  page.append(inactive?sellerActions(link('Về danh sách',adminAccounts)):
    sellerActions(link('Tạo tài khoản','#quan-ly/tao-tai-khoan',primary),link('Tài khoản đã vô hiệu',adminAccounts+'?inactive=1')));
}

async function adminProfilePage(page){
  const user=await api('sessions');
  const current=field('current','Mật khẩu hiện tại','password'), password=field('password','Mật khẩu mới','password');
  current.querySelector('input').required=false;
  Object.assign(password.querySelector('input'),{required:false,minLength:8,autocomplete:'new-password',placeholder:'Để trống nếu không đổi'});
  managementHeading(page,'Hồ sơ Admin');
  page.append(el('p','rating-notice','Admin quản lý hoạt động sàn.'),
    managementForm([field('name','Họ tên','text',user.name),readOnlyField('email','Email',user.email),
      field('phone','Điện thoại','tel',user.phone||''),readOnlyField('role','Vai trò • chỉ đọc',user.role),current,password],
    'Lưu hồ sơ',async values=>{
      if(values.password){
        if(!values.current)throw Error('Nhập mật khẩu hiện tại để đổi mật khẩu.');
        await api('shop/password','PUT',{current:values.current,password:values.password});
      }
      await api('shop/profile','PUT',{name:values.name,phone:values.phone});
      account=await api('sessions');
      location.hash='#quan-ly';
      tell('Đã lưu hồ sơ Admin.');
    }));
}

async function adminProductPage(page,data,query){
  const id=query.get('product'), model=data.products.find(p=>String(p.product_id)===id);
  const back=link('Về danh sách sản phẩm',sellerProducts);
  if(id&&!model){page.append(title('Không tìm thấy sản phẩm'),back);return;}
  const listUrl=params=>sellerProducts+'?'+new URLSearchParams(params);
  const productUrl=(params={})=>listUrl({product:id,...params});
  if(query.has('new')||query.get('view')==='edit'){
    const categories=await api('categories'), path=model?'shop/management/products/'+id:'';
    const product=model?(await api(path)).product:null;
    const shops=data.shops.filter(s=>s.status==='ACTIVE');
    if(!model&&!shops.length){page.append(title('Chưa có cửa hàng hoạt động'),back);return;}
    managementHeading(page,'Tạo / sửa sản phẩm quản trị');
    const category=selectField('categoryId','Danh mục',categories.map(c=>[c.categoryId,c.categoryName]));
    if(product)category.querySelector('select').value=product.category_id;
    const fields=[product?readOnlyField('store','Shop sở hữu',model.shop):
      selectField('store','Shop sở hữu',shops.map(s=>[s.store_id,s.name])),
      field('name','Tên sản phẩm','text',product?.name||''),category];
    if(product){
      const description=field('description','Mô tả','text',product.description||'');
      description.querySelector('input').required=false;
      fields.push(description,readOnlyField('status','Trạng thái',product.status));
    }else fields.push(field('variant','Tên phân loại'),field('price','Giá bán (đ)','number'),field('stock','Tồn kho','number','0'));
    page.append(managementForm(fields,'Lưu sản phẩm',async values=>{
      const {name,description,categoryId,variant,price,stock,store}=values;
      if(product)await api(path,'PUT',{name,description,categoryId});
      else await api('shop/admin/stores/'+store+'/products','POST',{name,variant,price,stock,categoryId});
      location.hash=product?productUrl():sellerProducts;
      tell('Đã lưu sản phẩm.');
    },[product?link('Xem loại sản phẩm',productUrl()):back]));
    return;
  }
  if(!model){
    managementHeading(page,'Kiểm duyệt sản phẩm');
    const products=data.products.map(p=>({...p,visibility:p.status==='APPROVED'?'Đang bán':'Chưa công khai',
      displayStatus:p.status==='PENDING'?'PENDING_REVIEW':p.status}));
    page.append(managementTable(products,[
      ['Sản phẩm',p=>'PR-'+String(p.product_id).padStart(3,'0')+' • '+p.name],['Shop',p=>p.shop],
      ['Danh mục',p=>p.category_name],['Trạng thái',p=>p.displayStatus],
      ['Thao tác',p=>link('Kiểm tra',listUrl({product:p.product_id}),'design-action seller-table-action')]
    ],[['category_name','Danh mục'],['shop','Shop'],['displayStatus','Trạng thái duyệt'],['visibility','Hiển thị']],null,true,{
      feedback:true,placeholder:'Tên sản phẩm, mã, shop',sorts:[['old','Mã sản phẩm tăng → Tên tăng'],['new','Mã sản phẩm giảm']],
      sort:(a,b,key)=>(key==='new'?-1:1)*(a.product_id-b.product_id)
    }));
    if(data.shops.some(s=>s.status==='ACTIVE'))page.append(sellerActions(link('Thêm sản phẩm theo quyền quản trị',listUrl({new:1}),primary)));
    return;
  }
  const path='shop/management/products/'+id;
  const {product,variants}=await api(path);
  const available=variants.filter(v=>!v.deleted_at);
  const selected=available.find(v=>[String(v.variant_id),v.name.replaceAll(' / ',' • ')].includes(query.get('variant')))||available[0];
  const selector=selected?{variant:selected.variant_id}:{};
  const detail=productUrl(selector);
  if(query.get('view')==='reject'&&product.status==='PENDING'){
    managementHeading(page,'Sản phẩm bị từ chối',product.name+' • '+model.shop);
    page.append(el('p','rating-notice','Sản phẩm sẽ chuyển sang trạng thái từ chối và không được công khai.'),
      managementForm([readOnlyField('product','Sản phẩm',product.name)],'Xác nhận từ chối',async()=>{
        await api('shop/products/'+id,'POST',{action:'reject'});
        location.hash=detail;
        tell('Đã từ chối sản phẩm.');
      },[link('Quay lại kiểm tra',detail)]));
    return;
  }
  managementHeading(page,'Chi tiết sản phẩm',['Sản phẩm',model.shop,product.name].join(' › '));
  const columns=el('div','management-product-columns'), image=card(), info=card();
  image.append(el('h2','','Ảnh đang chọn'),picture(productVariantImage(product.name,selected,product.thumbnail_url),'thumb',product.name));
  info.append(el('h2','',product.name));
  if(product.description)info.append(el('p','store-catalog-note',product.description));
  if(selected){
    const variantLabel=selected.name.replaceAll(' / ',' • ');
    image.append(el('p','',variantLabel),el('div',selected.stock>0?'receipt-notice':'rating-notice',selected.stock>0?'CÒN HÀNG':'TẠM HẾT HÀNG'));
    info.append(el('p','store-catalog-note','Giá bán'),el('strong','design-price seller-variant-price',currency(selected.price)));
    const choose=key=>{location.hash=productUrl({variant:key});};
    const picker=productOptionPicker(available.map(v=>({variantId:v.variant_id,name:v.name})),choose);
    if(picker){picker.update(selected.variant_id);info.append(picker.element);}
    else if(available.length>1){
      const menu=selectField('variant','Phân loại',available.map(v=>[v.variant_id,v.name]));
      menu.querySelector('select').value=selected.variant_id;
      menu.onchange=e=>choose(e.target.value);
      info.append(menu);
    }
    const selectedInfo=el('div','seller-variant-selection');
    selectedInfo.append(el('strong','','Đã chọn: '+variantLabel),
      el('p','store-catalog-note','Mã loại: '+(selected.sku||selected.variant_id)+' • Tồn kho: '+selected.stock));
    info.append(selectedInfo);
    if(!Number(selected.stock))info.append(el('p','rating-notice','Loại đang chọn đã hết hàng. Bạn có thể chọn màu hoặc đầu kết nối khác.'));
  }else info.append(el('p','','Chưa có phân loại đang bán.'));
  info.append(el('p','management-view-notice','CHẾ ĐỘ ADMIN • XEM THÔNG TIN'));
  columns.append(image,info);
  const general=card();
  general.append(el('h2','','Thông tin chung'),el('p','','Cửa hàng: '+model.shop+' • Danh mục: '+model.category_name));
  const review=card();
  review.append(el('h2','','Xét duyệt sản phẩm'),el('p','','Trạng thái: '+(labels[product.status]||product.status)));
  const actions=sellerActions(link('Sửa thông tin sản phẩm',productUrl({...selector,view:'edit'})),back);
  if(product.status==='PENDING'){
    actions.prepend(button('Duyệt sản phẩm',async()=>{
      await api('shop/products/'+id,'POST',{action:'approve'});
      await render();
      tell('Đã duyệt sản phẩm.');
    },primary),link('Yêu cầu bổ sung',productUrl({...selector,view:'reject'})));
  }
  if(product.status==='APPROVED')actions.append(productVisibilityButton(page,product));
  if(product.status==='HIDDEN')actions.append(button('Khôi phục sản phẩm',async()=>{
    await api(path+'/visibility','PUT',{action:'restore'});
    await render();
    tell('Đã khôi phục sản phẩm.');
  }));
  review.append(actions);
  page.append(columns,general,review);
}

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

async function adminWalletPage(page,data,query){
  const accounts=data.accounts.filter(a=>['CUSTOMER','SELLER'].includes(a.code));
  const target=accounts.find(a=>String(a.user_id)===query.get('wallet')||a.email===query.get('wallet'));
  const home=link('Về danh sách ví',adminWallet), ledger=link('Lịch sử giao dịch',adminWallet+'?ledger=1');
  if(query.has('ledger')){
    const entries=await api('shop/admin/ledger');
    managementHeading(page,'Sổ giao dịch ví');
    page.append(el('p','rating-notice','Sổ giao dịch chỉ đọc. Điều chỉnh số dư bằng giao dịch mới có lý do.'),
      managementTable(entries.map(e=>({...e,reference:'GD-'+e.transaction_id,orderReference:e.order_id?'UG'+e.order_id:''})),[
        ['Giao dịch / tham chiếu',e=>e.reference+(e.order_id?' • UG'+e.order_id:'')],
        ['Nghiệp vụ',e=>labels[e.type]||e.type],['Số tiền',e=>currency(e.amount)],
        ['Ví',e=>e.full_name+' • '+e.email],['Thời điểm',e=>date(e.created_at)]
      ],[['type','Loại'],['email','Ví']],null,true,{defaults:{q:query.get('q')||''},dateKey:'created_at',datePosition:2,placeholder:'Mã giao dịch, ví, đơn hàng'}),
      sellerActions(home));
    return;
  }
  if(query.has('result')&&target&&walletReceipt?.target===String(target.user_id)&&walletReceipt.actor===account.id){
    const result=walletReceipt;
    if(result.delta<0){
      sellerResult(page,'Đã trừ tiền demo','Đã trừ '+currency(-result.delta)+' khỏi ví '+target.full_name+
        '. Lý do: '+result.reason+'. Người thực hiện: '+account.name+'.',
        link('Xem giao dịch',adminWallet+'?ledger=1',primary),home);
      return;
    }
    managementHeading(page,'Điều chỉnh ví thành công',target.full_name+' • '+accountCode(target.user_id));
    page.append(managementAmounts('Dấu vết giao dịch',[
      ['Điều chỉnh',(result.delta>0?'+':'')+currency(result.delta)],['Số dư hiện tại',currency(target.balance)]
    ],'Actor: '+account.name+' • Lý do: '+result.reason),
    sellerActions(link('Lịch sử ví',adminWallet+'?ledger=1',primary),home));
    return;
  }
  if(query.has('wallet')&&!target){
    page.append(title('Không tìm thấy ví'),home);
    return;
  }
  const [lines,claims]=await Promise.all([api('shop/orders'),api('shop/claims')]);
  const orders=[...groupSellerOrders(lines).values()];
  const refunds=new Map();
  for(const claim of claims.filter(c=>c.status==='APPROVED')){
    const id=String(claim.order_id);
    refunds.set(id,(refunds.get(id)||0)+Number(claim.refunded||0));
  }
  function held(owner){
    if(owner.code==='CUSTOMER')return 0;
    const shop=data.shops.find(s=>String(s.owner_id)===String(owner.user_id));
    if(!shop)return 0;
    const unique=data.shops.filter(s=>s.name===shop.name).length===1;
    if(!unique&&orders.some(o=>o.store_id==null&&o.shop===shop.name))return null;
    return orders.filter(o=>!['CANCELLED','DELIVERED'].includes(o.status)&&
      (o.store_id!=null?String(o.store_id)===String(shop.store_id):o.shop===shop.name))
      .reduce((sum,order)=>sum+Math.max(0,order.total-(refunds.get(String(order.order_id))||0)),0);
  }
  if(!target){
    managementHeading(page,'Quản lý ví demo','Hai nhóm ví: Người mua • Người bán');
    page.append(el('p','rating-notice','Mọi điều chỉnh số dư đều cần lý do.'),
      managementTable(accounts,[
        ['Chủ ví',a=>a.full_name+' • '+accountCode(a.user_id)],['Nhóm ví',a=>a.code==='SELLER'?'Người bán':'Người mua'],
        ['Dùng được',a=>currency(a.balance)],['Đang chờ',a=>held(a)==null?'—':currency(held(a))],
        ['Thao tác',a=>link('Xem ví',adminWallet+'?wallet='+a.user_id,'design-action seller-table-action')]
      ],[],null,false),sellerActions(ledger));
    return;
  }
  const balance=Number(target.balance), debitMode=query.get('mode')==='debit';
  const direction=debitMode?readOnlyField('direction','Thao tác','DEBIT'):
    selectField('direction','Thao tác',[['credit','CREDIT • Cộng'],['debit','DEBIT • Trừ']]);
  const walletUrl=adminWallet+'?wallet='+encodeURIComponent(target.user_id);
  const targetShop=target.code==='SELLER'?data.shops.find(shop=>String(shop.owner_id)===String(target.user_id)):null;
  const targetName=targetShop?.name||target.full_name;
  const targetField=readOnlyField('target','Ví đích • chỉ đọc',targetName+' • '+target.code);
  const amount=field('amount','Số tiền dương','number'), pending=held(target), reason=field('reason','Lý do bắt buộc');
  Object.assign(amount.querySelector('input'),{min:1,step:1,max:1000000000});
  const isDebit=()=>debitMode||direction.querySelector('select').value==='debit';
  const calculate=()=>Number(amount.querySelector('input').value)*(isDebit()?-1:1);
  const form=managementForm(debitMode?[targetField,amount,reason,direction]:[direction,amount,reason,targetField],
    debitMode?'Xác nhận trừ tiền':'Xác nhận ghi giao dịch',async values=>{
      const delta=calculate(), note=values.reason.trim();
      if(!note||!delta)throw Error('Kiểm tra số tiền và lý do điều chỉnh.');
      if(balance+delta<0){
        const error=el('section');
        const previousTitle=heading.textContent, previousSubtitle=subtitle.textContent;
        heading.textContent='Không thể trừ quá số dư';
        subtitle.textContent='Ví demo • '+target.full_name;
        const alert=el('p','payment-case-notice','Yêu cầu trừ '+currency(-delta)+
          ', nhưng số dư khả dụng là '+currency(balance)+'. Yêu cầu chưa được ghi.');
        alert.setAttribute('role','alert');
        const edit=button('Sửa số tiền',()=>{
          error.remove();
          heading.textContent=previousTitle;
          subtitle.textContent=previousSubtitle;
          form.hidden=false;
          amount.querySelector('input').focus();
        },primary);
        error.append(alert,sellerActions(edit,home));
        form.hidden=true;
        page.append(error);
        edit.focus();
        return;
      }
      await api('shop/wallet','POST',{accountId:target.user_id,amount:delta,reason:note});
      walletReceipt={target:String(target.user_id),actor:account.id,delta,reason:note};
      location.hash=adminWallet+'?wallet='+target.user_id+'&result=1';
    },[home,link(debitMode?'Chuyển sang cộng':'Chuyển sang trừ tiền',walletUrl+(debitMode?'':'&mode=debit'))]);
  const preview=el('div','admin-wallet-preview');
  form.querySelector('.seller-actions').before(preview);
  function refresh(){
    const delta=calculate(), debit=isDebit();
    preview.replaceChildren(managementAmounts(debitMode?'Xem trước':'Xem trước thay đổi',[
      ['Khả dụng trước',currency(balance)],[debit?'Sẽ trừ':'Điều chỉnh CREDIT',currency(delta)],
      ['Khả dụng sau',balance+delta<0?'—':currency(balance+delta)],
      ...(!debitMode?[['Đang chờ',pending==null?'—':currency(pending)]]:[])
    ]));
    if(balance+delta<0)preview.firstChild.append(el('p','rating-notice','Số tiền trừ vượt quá số dư khả dụng.'));
  }
  form.addEventListener('input',refresh);
  refresh();
  managementHeading(page,debitMode?'Trừ tiền demo khỏi ví':target.code==='SELLER'?'Điều chỉnh ví Seller '+targetName:'Cộng / trừ tiền demo',debitMode?
    'Chỉ trừ từ số dư khả dụng.':target.code==='SELLER'?accountCode(target.user_id)+' • SELLER • Chỉ điều chỉnh số dư khả dụng':
    'Ví được chọn: '+target.full_name+' • '+accountCode(target.user_id)+' • '+currency(balance));
  const subtitle=page.lastElementChild,heading=subtitle.previousElementSibling;
  page.append(form);
}

async function adminClaimsPage(page,query){
  const claims=await api('shop/claims'),id=query.get('claim');
  const claim=claims.find(c=>String(c.complaint_id)===id);
  const url=adminClaims+'?claim='+encodeURIComponent(id||'');
  const home=link('Về khiếu nại',adminClaims);
  if(id&&!claim){page.append(title('Không tìm thấy khiếu nại'),home);return;}
  if(claim&&claim.status!=='PENDING'){
    const approved=claim.status==='APPROVED';
    if(query.get('view')==='customer'){
      managementHeading(page,approved?'Khiếu nại đã được giải quyết':'Yêu cầu hoàn tiền đã bị từ chối',
        claimCode(id)+' • Đơn UG'+claim.order_id);
      const result=card();
      result.append(el('h2','','Kết luận'),el('p','',approved?'Đã hoàn '+currency(claim.refunded||0)+' vào ví Customer.':
        'Yêu cầu hoàn tiền đã bị từ chối.'));
      page.append(result,sellerActions(link('Về hồ sơ',url)));
      return;
    }
    managementHeading(page,approved?'Đã duyệt và hoàn tiền':'Đã từ chối yêu cầu hoàn tiền',claimCode(id)+' • Đơn UG'+claim.order_id);
    page.append(el('p','store-catalog-note',approved?'Đã hoàn '+currency(claim.refunded||0)+' vào ví người mua.':'Số dư ví của hai bên được giữ nguyên.'),sellerActions(home));
    return;
  }
  if(claim&&query.get('view')==='refund'){
    const subtitle=claimCode(id)+' • Đơn UG'+claim.order_id;
    managementHeading(page,'Khiếu nại / Xử lý hoàn tiền',subtitle);
    page.append(el('p','store-catalog-note',claim.reason),
      el('p','store-catalog-note',claim.requested==null?'Hoàn theo số tiền còn lại của đơn.':'Số tiền hoàn: '+currency(claim.requested)));
    async function decide(action){
      try{
        await api('shop/claims/'+id+'/decision','POST',{action});
      }catch(error){
        if(action!=='approve'||!error.message.includes('Số dư ví không đủ'))throw error;
        const heading=title('Chưa thể thực hiện hoàn tiền');
        const message=el('p','store-catalog-note','Số dư ví người bán thấp hơn số tiền hoàn. Khiếu nại vẫn đang chờ xử lý.');
        message.setAttribute('role','alert');
        page.replaceChildren(...Array.from(page.children).slice(0,1),heading,
          el('p','store-catalog-note',subtitle),message,
          sellerActions(home,button('Xem lại yêu cầu',()=>render())));
        return;
      }
      await render();
    }
    const approveLabel=claim.requested==null?'Duyệt hoàn tiền':'Duyệt và hoàn '+currency(claim.requested);
    page.append(sellerActions(button(approveLabel,()=>confirmRemoval(page,{
      title:'Duyệt yêu cầu hoàn tiền?',detail:claimCode(id),
      confirmLabel:approveLabel,cancelLabel:'Quay lại',remove:()=>decide('approve')
    }),primary),button('Từ chối yêu cầu',()=>confirmRemoval(page,{
      title:'Từ chối yêu cầu hoàn tiền?',detail:claimCode(id),
      confirmLabel:'Từ chối yêu cầu',cancelLabel:'Quay lại',remove:()=>decide('reject')
    })),link('Đọc chat theo hồ sơ','#quan-ly/hoi-thoai?claim='+id),home));
    return;
  }
  const entries=claim?[claim]:query.get('status')==='pending'?claims.filter(c=>c.status==='PENDING'):claims;
  managementHeading(page,'Khiếu nại giao dịch');
  page.append(managementTable(entries,[
    ['Hồ sơ',c=>link(claimCode(c.complaint_id)+' • UG'+c.order_id,adminClaims+'?claim='+c.complaint_id)],
    ['Vấn đề',c=>c.reason],['Yêu cầu hoàn',c=>c.requested==null?'—':currency(c.requested)],
    ['Trạng thái',c=>c.status]
  ],[],null,false));
  if(claim)page.append(sellerActions(link('Đọc chat theo hồ sơ','#quan-ly/hoi-thoai?claim='+id),
    link('Xem và xử lý hoàn tiền',url+'&view=refund',primary),home));
}
