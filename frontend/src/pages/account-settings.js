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
