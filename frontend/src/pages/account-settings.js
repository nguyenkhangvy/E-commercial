async function accountSettings(page) {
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
  const changePassword=submitForm([current,pass],'Lưu mật khẩu',async d=>{await api('shop/password','PUT',d);tell('Đã đổi mật khẩu.');await render();});
  const securityFields=el('div','registration-grid');
  securityFields.append(current,pass);changePassword.prepend(securityFields);
  security.append(el('h2','','Đổi mật khẩu'),changePassword);
  profile.append(security);
  const actions=el('div','store-actions');
  actions.append(link('Sổ địa chỉ','#dia-chi'),link('Mục đã lưu','#muc-da-luu'),link('Tin nhắn','#tin-nhan'),
    button('Đăng xuất',async()=>{await api('sessions','DELETE');account=null;nextAfterLogin=null;redirect('#dang-nhap');}));
  page.append(profile,actions);
}
function groupRegistrationFields(form,fields) {
  const group=el('fieldset','registration-fields');
  const grid=el('div','registration-grid');
  grid.append(...fields);
  group.append(el('legend','','Thông tin'),grid);
  form.prepend(group);
}
