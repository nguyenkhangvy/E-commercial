'use strict';

// One page for the login (mode 'login') and the two sign-up forms (mode 'signup': customer, or seller with a shop)
async function login(page,key,mode) {
  const intro=el('aside','auth-intro');
  intro.append(link('UniGear','#san-pham','auth-brand'),el('span','auth-badge','CÔNG NGHỆ CHO SINH VIÊN'),
    title('Kết nối góc học tập với thế giới công nghệ.'),el('p','auth-tagline','Mua sắm thông minh. Bán hàng dễ dàng.\nMột cộng đồng, nhiều lựa chọn.'),
    picture('assets/figma/auth-headphones.svg',''));
  page.className='live-login';
  const panel=el('section','auth-fields');
  const signup=mode==='signup', seller=key==='seller';
  panel.append(el('h2','',signup?(seller?'Đăng ký mở shop':'Tạo tài khoản'):'Đăng nhập UniGear'),
    el('p','auth-description',signup
      ? (seller?'Bán hàng cho sinh viên trên UniGear. Hồ sơ sẽ được xét duyệt trước khi shop hoạt động.':'Mua sắm đồ công nghệ từ nhiều shop chỉ với một tài khoản.')
      : 'Chào mừng bạn trở lại!'));
  const email=field('email','Email','email'), password=field('password','Mật khẩu','password');
  let fields=[email,password];
  if(signup){
    const passwordInput=password.querySelector('input');
    passwordInput.autocomplete='new-password';
    passwordInput.minLength=8;passwordInput.placeholder='Tối thiểu 8 ký tự';
    const confirmation=field('confirmPassword','Xác nhận mật khẩu','password');
    confirmation.querySelector('input').autocomplete='new-password';
    confirmation.querySelector('input').placeholder='Nhập lại mật khẩu';
    fields=[field('fullName','Họ tên'),email,field('phone','Số điện thoại','tel'),password,confirmation,
      ...(seller?[field('shop','Tên shop'),field('address','Địa chỉ shop')]:[])];
  }
  const form=submitForm(fields,signup?(seller?'Gửi đăng ký':'Tạo tài khoản'):'Đăng nhập',async data=>{
    if(signup){
      if(data.password!==data.confirmPassword) throw Error('Mật khẩu xác nhận không khớp.');
      const body={fullName:data.fullName,password:data.password,email:data.email,phone:data.phone};
      if(seller) await api('shop/seller','POST',{account:body,phone:data.phone,name:data.shop,address:data.address});
      else await api('users','POST',body);
    }
    const signal=AbortSignal.timeout(10000);
    try {
      await api('sessions','POST',{email:data.email,password:data.password},signal);
      account=await api('sessions','GET',undefined,signal);
    } catch(error) {
      if(signal.aborted) throw Error('Kết nối chậm, chưa đăng nhập được. Vui lòng thử lại.');
      if(error.details?.includes('User is disabled')){
        redirect('#tai-khoan-vo-hieu');
        return;
      }
      throw error;
    }
    const key = role();
    const home = {customer: '#san-pham', seller: '#ho-so-mo-shop', admin: '#quan-ly'};
    const destination = nextAfterLogin?.key === key ? nextAfterLogin.hash : home[key];
    nextAfterLogin = null;
    redirect(destination || home[key]);
  }, signup ? 'Đang gửi…' : 'Đang đăng nhập…');
  if(signup){
    page.className='live-registration auth-paper';
    panel.className='registration-panel';
    groupRegistrationFields(form,fields);
    form.append(link('Đã có tài khoản? Đăng nhập','#dang-nhap'));
    // One "create account" door on the login page; the shop sign-up is offered from here
    form.append(seller?link('Chỉ muốn mua hàng? Tạo tài khoản mua hàng','#dang-ky/customer'):
      link('Bạn muốn bán hàng trên UniGear? Đăng ký mở shop','#dang-ky/seller'));
    panel.append(form);
    page.append(panel);
    return;
  }
  // Like the big sites: one outlined "create account" button under a divider
  panel.append(form,el('hr','auth-divider'),link('Tạo tài khoản mới','#dang-ky/customer','design-action auth-create'));
  page.append(intro,panel);
}
