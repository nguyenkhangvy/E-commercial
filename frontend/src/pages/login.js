'use strict';

async function login(page,key,mode) {
  const info=storeRoles.find(r=>r.key===key)||storeRoles[0], intro=el('aside','auth-intro');
  intro.append(link('UniGear','#bat-dau','auth-brand'),el('span','auth-badge','CÔNG NGHỆ CHO SINH VIÊN'),
    title('Kết nối góc học tập với thế giới công nghệ.'),el('p','auth-tagline','Mua sắm thông minh. Bán hàng dễ dàng.\nMột cộng đồng, nhiều lựa chọn.'),
    picture('assets/figma/auth-headphones.svg',''));
  page.className='live-login';
  const panel=el('section','auth-fields');
  const signup=mode!=='login', seller=key==='seller', registration=mode==='signup';
  const caption=mode==='setup'?'Thiết lập quản trị viên':signup?(seller?'Đăng ký mở shop':'Tạo tài khoản Customer'):'Đăng nhập UniGear';
  panel.append(el('h2','',caption),el('p','auth-description',registration
    ? (seller?'Tạo tài khoản SELLER và một cửa hàng • Cần Admin phê duyệt':'Bắt đầu tìm phụ kiện công nghệ phù hợp với bạn')
    : 'Một tài khoản cho người mua, người bán và quản trị viên. Hệ thống tự mở đúng không gian của bạn.'));
  const fields=[field('email','Email','email'),field('password','Mật khẩu','password')];
  if(signup){
    fields[1].querySelector('input').autocomplete='new-password';fields[1].querySelector('input').minLength=6;
    fields.unshift(field('fullName',registration?'Họ tên':'Họ và tên'));fields.push(field('phone',registration?'Điện thoại':'Số điện thoại','tel'));
    if(seller) {
      fields.push(field('shop','Tên shop'),field('address','Địa chỉ shop'));
      for(const [key,label,max] of [['description','Mô tả',1000],['commitment','Cam kết',500],['province','Tỉnh/thành',100],['category','Ngành hàng',150]]){
        const input=field(key,label);
        input.querySelector('input').maxLength=max;
        fields.push(input);
      }
    }
    if(registration && !seller){
      const confirmation=field('confirmPassword','Xác nhận mật khẩu','password');
      confirmation.querySelector('input').autocomplete='new-password';
      const password=fields[2].querySelector('input');
      password.minLength=8;password.placeholder='Tối thiểu 8 ký tự';
      confirmation.querySelector('input').placeholder='Nhập lại mật khẩu';
      const fixedRole=field('role','Vai trò cố định','text','CUSTOMER');
      fixedRole.querySelector('input').readOnly=true;
      fields.push(confirmation,fixedRole);
      [fields[2],fields[3]]=[fields[3],fields[2]];
    }
  }
  const form=submitForm(fields,registration?(seller?'Gửi yêu cầu mở shop':'Tạo tài khoản'):signup?caption:'Đăng nhập',async data=>{
    if(signup){
      if(registration && !seller && data.password!==data.confirmPassword) throw Error('Mật khẩu xác nhận không khớp.');
      const body={fullName:data.fullName,password:data.password,email:data.email,phone:data.phone};
      if(mode==='setup') await api('local/setup','POST',body);
      else if(seller) {
        const {phone,shop,address,description,commitment,province,category}=data;
        await api('shop/seller','POST',{account:body,phone,name:shop,address,description,commitment,province,category});
      }
      else await api('users','POST',body);
    }
    const signal=AbortSignal.timeout(10000);
    try {
      await api('sessions?role='+info.key,'POST',{email:data.email,password:data.password},signal);
      account=await api('sessions','GET',undefined,signal);
    } catch(error) {
      if(signal.aborted) throw Error('Máy chủ đăng nhập chưa phản hồi. Vui lòng thử lại.');
      if(error.status===401) throw Error('Email hoặc mật khẩu chưa đúng.');
      if(error.status===403&&error.message==='User is disabled'){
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
  if(registration){
    page.className='live-registration auth-paper';
    panel.className='registration-panel';
    if(!seller) panel.append(el('p','auth-role-notice','Ví UniGear được tạo với số dư 0đ. Quản trị viên có thể cấp số dư cho ví.'));
    groupRegistrationFields(form,fields);
    form.append(link(seller?'Quay lại đăng nhập':'Đã có tài khoản','#dang-nhap/'+info.key));
    panel.append(form);
    page.append(panel);
    return;
  }
  panel.append(form);
  if(!signup){
    panel.append(link('Quên mật khẩu',key==='customer'?'#khoi-phuc':'#khoi-phuc?role='+key));
    if(key==='admin'){
      const local=await fetch('api/local/setup');
      if(local.ok && await local.json()) panel.append(link('Thiết lập quản trị viên','#thiet-lap/admin'));
    } else {
      if(!seller) panel.append(el('p','auth-account-prompt','Chưa có tài khoản?'),link('Tạo tài khoản mua hàng','#dang-ky/customer'));
      panel.append(link('Đăng ký mở shop','#dang-ky/seller'));
      if(seller){
        const statuses=el('div','auth-status-links');
        statuses.append(link('Hồ sơ chờ duyệt','#ho-so-mo-shop?status=pending'),
          link('Hồ sơ cần bổ sung','#ho-so-mo-shop?status=revision'));
        panel.append(statuses);
      }
    }
  } else panel.append(link('Đã có tài khoản? Đăng nhập','#dang-nhap/'+info.key));
  if(!signup) panel.append(el('p','auth-role-notice','Tài khoản có một vai trò cố định từ khi tạo. Đăng nhập sẽ mở đúng không gian của tài khoản.'));
  panel.append(link('Về trang bắt đầu','#bat-dau',signup?'design-action':'design-action auth-back'));page.append(intro,panel);
}
