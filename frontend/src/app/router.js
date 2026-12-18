'use strict';

async function render() {
  const version=++renderVersion, hash=location.hash.slice(1)||'bat-dau';
  const [path,search]=hash.split('?'),query=new URLSearchParams(search);
  const productAlias=/^san-pham-(\d+)$/.exec(path);
  const [screen,id]=productAlias?['p',productAlias[1]]:path.split('/');
  const entry=['bat-dau','khong-gian'].includes(screen), auth=['dang-nhap','dang-ky','thiet-lap'].includes(screen);
  const isRecovery=['khoi-phuc','dat-lai-mat-khau','tai-khoan-vo-hieu'].includes(screen);
  const header=document.querySelector('.design-header');
  header.hidden=entry||auth||isRecovery||screen==='quan-ly'||screen==='ho-so-mo-shop'||screen==='sua-san-pham'||(screen==='tin-nhan'&&role()==='seller');byId('bat-dau').hidden=screen!=='bat-dau';byId('khong-gian').hidden=screen!=='khong-gian';
  const host=byId('screen');host.hidden=entry;document.title='UniGear';
  document.querySelector('.live-mobile-nav').hidden=header.hidden;
  if(entry){
    if (!location.hash) {
      redirect(account ? (role() === 'seller' || role() === 'admin' ? '#quan-ly' : '#san-pham') : '#dang-nhap');
      return;
    }
    if (screen === 'khong-gian') showStoreGuide(query.get('view') || 'roles');
    host.replaceChildren();
    window.scrollTo(0,0);
    return;
  }
  const page=el('section','live-page');
  try {
    if(screen==='khoi-phuc'||screen==='dat-lai-mat-khau')recovery(page,screen==='dat-lai-mat-khau',query.get('code'),query.get('role'));
    else if(screen==='tai-khoan-vo-hieu'){
      page.classList.add('disabled-account-page');
      const loginRole=['seller','admin'].includes(id)?id:'customer';
      page.append(title('Tài khoản đang bị vô hiệu hóa'),
        el('p','store-catalog-note','UniGear'),
        el('p','payment-case-notice','Bạn chưa thể sử dụng tài khoản này. Hãy liên hệ quản trị viên để được hỗ trợ.'),
        link('Về đăng nhập','#dang-nhap/'+loginRole,primary));
    }
    else if(auth)await login(page,id||'customer',screen==='dang-nhap'?'login':screen==='thiet-lap'?'setup':'signup');
    else if(['san-pham','catalog','shop'].includes(screen))await catalog(page,query,screen==='shop'?Number(id):null);
    else if(screen==='p')await product(page,id,query);
    else if(screen==='chinh-sach')shoppingPolicy(page);
    else if(screen==='thanh-toan'&&query.get('case')==='balance')
      paymentIssue(page,'balance','Khi số dư ví thấp hơn tổng đơn, hãy giảm số lượng hoặc xem lại số dư.');
    else if(screen==='thanh-toan'&&query.get('case')==='stock')
      paymentIssue(page,'stock','Nếu một người mua khác đã mua món cuối, hãy cập nhật giỏ hoặc chọn phân loại khác.');
    else if(screen==='kiem-tra-thanh-toan')await checkoutStatus(page);
    else if(!account&&screen==='quan-ly'){
      const requestedRole=query.get('role');
      if(['seller','admin'].includes(requestedRole))redirectToLogin(requestedRole);
      else{nextAfterLogin=null;redirect('#khong-gian');}
      return;
    }
    else if(!account&&screen==='ho-so-mo-shop'&&['pending','revision'].includes(query.get('status'))){
      page.className='live-registration auth-paper';
      const panel=el('section','registration-panel');
      panel.append(title(query.get('status')==='pending'?'Hồ sơ đang chờ duyệt':'Hồ sơ cần bổ sung'),
        el('p','auth-role-notice','Đăng nhập bằng tài khoản Seller để xem hồ sơ và trạng thái xử lý.'),
        button('Đăng nhập Seller',()=>redirectToLogin('seller'),primary),
        link('Quay lại','#dang-nhap/seller'));
      page.append(panel);
    }
    else if(!account){redirectToLogin(screen==='ho-so-mo-shop'?'seller':'customer');return;}
    else if(screen==='gio-hang'||screen==='thanh-toan')await cartPage(page,screen==='thanh-toan');
    else if(screen==='ho-so-mo-shop')await sellerApplicationPage(page);
    else if(screen==='dat-hang'){
      const records=await api('shop/orders');
      const orders=new Map();
      for(const line of records){
        const key=String(line.order_id);
        const entry=orders.get(key)||{...line,paid:Number(line.shipping_fee)-Number(line.discount)};
        entry.paid+=lineTotal(line);
        orders.set(key,entry);
      }
      const ids=id?.split(',')||[];
      if(!ids.length||new Set(ids).size!==ids.length||ids.some(key=>!orders.has(key))){redirect('#don-hang');return;}
      const paidTotal=ids.reduce((total,id)=>total+orders.get(id).paid,0);
      page.append(title('Đặt hàng thành công!'),
        el('p','store-catalog-note','Đã thanh toán '+currency(paidTotal)+' qua Ví UniGear'),
        el('p','receipt-notice','Đã tạo '+ids.length+' đơn theo shop. Bạn có thể xem lại trang này mà không thanh toán lại.'),
        managementTable(ids.map(key=>orders.get(key)),[
          ['Mã đơn / shop',order=>'UG'+order.order_id+' · '+order.shop],
          ['Tiền đã trả',order=>currency(order.paid)],
          ['Trạng thái',order=>labels[order.status]||order.status],
          ['Thao tác',order=>link('Xem đơn','#order/'+order.order_id)]
        ],[],null,false));
      const summary=card();
      summary.append(el('h2','','Đã ghi nhận trong cùng một lần mua'),
        el('p','','Tổng đã trả '+currency(ids.reduce((total,key)=>total+orders.get(key).paid,0))));
      const actions=el('div','store-actions');
      actions.append(link('Theo dõi đơn hàng','#don-hang',primary),link('Lịch sử ví','#vi'),link('Về trang chủ','#san-pham'));
      page.append(summary,actions);
    }else if(screen==='order'&&role()==='admin'){redirect(sellerOrders+'?order='+encodeURIComponent(id));return;}
    else if(screen==='order'&&role()==='seller'){redirect(sellerOrderUrl(id));return;}
    else if(screen==='don-hang'&&role()==='seller'){redirect(sellerOrders+(query.size?'?'+query:''));return;}
    else if(screen==='don-hang'||screen==='order')await ordersPage(page,query.get('tab')||'all',screen==='order'?id:null,query.get('review')||query.get('rate'),query.get('view'),query.get('claim'),null,query.get('stars'));
    else if(screen==='muc-da-luu')await savedPage(page);
    else if(screen==='vi')await walletPage(page);
    else if(screen==='quan-ly')await workspace(page,id,query);
    else if(screen==='tin-nhan'){
      if(role()==='seller')await workspace(page,'tin-nhan',new URLSearchParams({room:id||'',recipient:query.get('buyer')||''}));
      else await inbox(page,id,null,query.get('shop'));
    }
    else if(screen==='dia-chi')await addressesPage(page,query.get('id'));
    else if(screen==='tai-khoan'&&(role()==='seller'||role()==='admin')){redirect(sellerProfile+(query.size?'?'+query:''));return;}
    else if(screen==='ho-so-da-luu'){
      if(!requireBuyer())return;
      if(window.history.state?.savedProfile!==account.id){redirect('#tai-khoan');return;}
      page.append(title('Đã lưu hồ sơ'),el('p','store-catalog-note','Hồ sơ UniGear'),
        el('p','receipt-notice','Thông tin hồ sơ đã được lưu.'),link('Về hồ sơ','#tai-khoan',primary));
    }
    else if(screen==='tai-khoan')await accountSettings(page,query.get('view'));
    else if(screen==='sua-san-pham')await workspace(page,'sua-san-pham',new URLSearchParams({product:id,variant:query.get('variant')||''}));
    else{redirect('#bat-dau');return;}
  }catch(e){
    if(version!==renderVersion)return;
    if(e.status===401&&account){const key=role();account=null;redirectToLogin(key);return;}
    page.replaceChildren(title('Chưa thể mở trang'),el('p','',e.message),button('Thử lại',render),link('Về cửa hàng','#san-pham'));
  }
  if(version!==renderVersion)return;
  host.replaceChildren(page);document.title=(page.querySelector('h1,h2')?.textContent||'Cửa hàng')+' | UniGear';
  const activeNav={
    catalog:'#san-pham',p:'#san-pham',shop:'#san-pham','chinh-sach':'#san-pham',
    'thanh-toan':'#gio-hang','dat-hang':'#san-pham','kiem-tra-thanh-toan':'#gio-hang',
    order:'#don-hang','dia-chi':'#tai-khoan'
  }[screen]||'#'+screen;
  for(const a of header.querySelectorAll('nav a')){
    if(a.hash===activeNav)a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  window.scrollTo(0,0);
}
byId('search').onsubmit=e=>{e.preventDefault();location.hash='catalog?q='+encodeURIComponent(byId('keyword').value.trim());};
buildStoreEntrance(()=>account?{role:role()}:null, '#ho-so-mo-shop');
(async()=>{
  try{account=await api('sessions');}catch(e){if(e.status!==401)tell(e.message);}
  window.addEventListener('hashchange',render);await render();
})();
