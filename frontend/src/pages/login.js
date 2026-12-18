'use strict';

// One page for the login (mode 'login') and the two sign-up forms (mode 'signup': customer, or seller with a shop)
async function login(page,key,mode) {
  const info=storeRoles.find(r=>r.key===key)||storeRoles[0], intro=el('aside','auth-intro');
  intro.append(link('UniGear','#san-pham','auth-brand'),el('span','auth-badge','CÔNG NGHỆ CHO SINH VIÊN'),
    title('Kết nối góc học tập với thế giới công nghệ.'),el('p','auth-tagline','Mua sắm thông minh. Bán hàng dễ dàng.\nMột cộng đồng, nhiều lựa chọn.'),
    picture('assets/figma/auth-headphones.svg',''));
  page.className='live-login';
  const panel=el('section','auth-fields');
  const signup=mode==='signup', seller=key==='seller';
  panel.append(el('h2','',signup?(seller?'Đăng ký mở shop':'Tạo tài khoản Customer'):'Đăng nhập UniGear'),
    el('p','auth-description',signup
      ? (seller?'Tạo tài khoản SELLER và một cửa hàng • Cần Admin phê duyệt':'Bắt đầu tìm phụ kiện công nghệ phù hợp với bạn')
      : 'Một tài khoản cho người mua, người bán và quản trị viên. Hệ thống tự mở đúng không gian của bạn.'));
  const email=field('email','Email','email'), password=field('password','Mật khẩu','password');
  let fields=[email,password];
  if(signup){
    const passwordInput=password.querySelector('input');
    passwordInput.autocomplete='new-password';
    passwordInput.minLength=8;passwordInput.placeholder='Tối thiểu 8 ký tự';
    const confirmation=field('confirmPassword','Xác nhận mật khẩu','password');
    confirmation.querySelector('input').autocomplete='new-password';
    confirmation.querySelector('input').placeholder='Nhập lại mật khẩu';
    fields=[field('fullName','Họ tên'),email,field('phone','Điện thoại','tel'),password,confirmation,
      ...(seller?[field('shop','Tên shop'),field('address','Địa chỉ shop')]:[readOnlyField('role','Vai trò cố định','CUSTOMER')])];
  }
  const form=submitForm(fields,signup?(seller?'Gửi yêu cầu mở shop':'Tạo tài khoản'):'Đăng nhập',async data=>{
    if(signup){
      if(data.password!==data.confirmPassword) throw Error('Mật khẩu xác nhận không khớp.');
      const body={fullName:data.fullName,password:data.password,email:data.email,phone:data.phone};
      if(seller) await api('shop/seller','POST',{account:body,phone:data.phone,name:data.shop,address:data.address});
      else await api('users','POST',body);
    }
    const signal=AbortSignal.timeout(10000);
    try {
      await api('sessions?role='+info.key,'POST',{email:data.email,password:data.password},signal);
      account=await api('sessions','GET',undefined,signal);
    } catch(error) {
      if(signal.aborted) throw Error('Máy chủ đăng nhập chưa phản hồi. Vui lòng thử lại.');
      if(error.details?.includes('User is disabled')){
        redirect('#tai-khoan-vo-hieu/'+info.key);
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
    if(!seller) panel.append(el('p','auth-role-notice','Ví UniGear được tạo với số dư 0đ. Quản trị viên có thể cấp số dư cho ví.'));
    groupRegistrationFields(form,fields);
    form.append(link(seller?'Quay lại đăng nhập':'Đã có tài khoản','#dang-nhap/'+info.key));
    panel.append(form);
    page.append(panel);
    return;
  }
  panel.append(form,el('p','auth-account-prompt','Chưa có tài khoản?'),
    link('Tạo tài khoản mua hàng','#dang-ky/customer'),link('Đăng ký mở shop','#dang-ky/seller'),
    link('Xem cửa hàng, chưa cần đăng nhập','#san-pham'));
  page.append(intro,panel);
}
