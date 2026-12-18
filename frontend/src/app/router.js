'use strict';

// The site opens on the store, like any shop: visitors browse first and log in when they buy.
// A logged-in seller or admin goes straight to their own space.
const homePage=()=>account&&role()!=='customer'?'#quan-ly':'#san-pham';

async function render() {
  const version=++renderVersion;
  const [path,search]=location.hash.slice(1).split('?'),query=new URLSearchParams(search);
  const productAlias=/^san-pham-(\d+)$/.exec(path);
  const [screen,id]=productAlias?['p',productAlias[1]]:path.split('/');
  if(!screen){redirect(homePage());return;}
  const auth=['dang-nhap','dang-ky','tai-khoan-vo-hieu'].includes(screen);
  const header=document.querySelector('.design-header'), host=byId('screen');
  header.hidden=auth||screen==='quan-ly'||screen==='ho-so-mo-shop'||screen==='sua-san-pham'||(screen==='tin-nhan'&&role()==='seller');
  document.title='UniGear';
  document.querySelector('.live-mobile-nav').hidden=header.hidden;
  const page=el('section','live-page');
  try {
    if(screen==='tai-khoan-vo-hieu'){
      page.classList.add('disabled-account-page');
      page.append(title('Tài khoản của bạn đã bị khóa'),
        el('p','payment-case-notice','Vui lòng liên hệ quản trị viên UniGear để được hỗ trợ.'),
        link('Về đăng nhập','#dang-nhap',primary));
    }
    else if(auth)await login(page,id||'customer',screen==='dang-nhap'?'login':'signup');
    else if(['san-pham','catalog','shop'].includes(screen))await catalog(page,query,screen==='shop'?Number(id):null);
    else if(screen==='p')await product(page,id,query);
    else if(screen==='chinh-sach')shoppingPolicy(page);
    else if(screen==='kiem-tra-thanh-toan')await checkoutStatus(page);
    else if(!account&&screen==='quan-ly'){
      const requestedRole=query.get('role');
      if(['seller','admin'].includes(requestedRole))redirectToLogin(requestedRole);
      else{nextAfterLogin=null;redirect('#dang-nhap');}
      return;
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
        el('p','receipt-notice',ids.length>1?'Bạn mua từ '+ids.length+' shop nên đơn hàng được tách thành '+ids.length+' đơn.':'Shop sẽ sớm xác nhận đơn hàng của bạn.'),
        managementTable(ids.map(key=>orders.get(key)),[
          ['Đơn hàng',order=>'UG'+order.order_id+' · '+order.shop],
          ['Tổng tiền',order=>currency(order.paid)],
          ['Trạng thái',order=>labels[order.status]||order.status],
          ['Thao tác',order=>link('Xem đơn','#order/'+order.order_id)]
        ],[],null,false));
      const actions=el('div','store-actions');
      actions.append(link('Theo dõi đơn hàng','#don-hang',primary),link('Lịch sử ví','#vi'),link('Về trang chủ','#san-pham'));
      page.append(actions);
    }else if(screen==='order'&&role()==='admin'){redirect(sellerOrders+'?order='+encodeURIComponent(id));return;}
    else if(screen==='order'&&role()==='seller'){redirect(sellerOrderUrl(id));return;}
    else if(screen==='don-hang'&&role()==='seller'){redirect(sellerOrders+(query.size?'?'+query:''));return;}
    else if(screen==='don-hang'||screen==='order')await ordersPage(page,query.get('tab')||'all',screen==='order'?id:null,query.get('review'),query.get('view'),query.get('claim'),query.get('stars'));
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
      page.append(title('Đã lưu hồ sơ'),el('p','receipt-notice','Thông tin hồ sơ đã được lưu.'),link('Về hồ sơ','#tai-khoan',primary));
    }
    else if(screen==='tai-khoan')await accountSettings(page);
    else if(screen==='sua-san-pham')await workspace(page,'sua-san-pham',new URLSearchParams({product:id,variant:query.get('variant')||''}));
    else{redirect(homePage());return;}
  }catch(e){
    if(version!==renderVersion)return;
    if(e.status===401&&account){const key=role();account=null;redirectToLogin(key);return;}
    page.replaceChildren(title('Chưa thể mở trang'),el('p','',e.message),button('Thử lại',render),link('Về cửa hàng','#san-pham'));
  }
  if(version!==renderVersion)return;
  host.replaceChildren(page);byId('policy-footer').hidden=false;document.title=((screen==='dang-nhap'?page.querySelector('.auth-fields h2'):page.querySelector('h1')||page.querySelector('h2'))?.textContent||'Cửa hàng')+' | UniGear';
  const activeNav={
    catalog:'#san-pham',p:'#san-pham',shop:'#san-pham','chinh-sach':'#san-pham',
    'thanh-toan':'#gio-hang','dat-hang':'#san-pham','kiem-tra-thanh-toan':'#gio-hang',
    order:'#don-hang','dia-chi':'#tai-khoan'
  }[screen]||'#'+screen;
  for(const a of document.querySelectorAll('.design-header nav a, .live-mobile-nav a')){
    // Guests see "Đăng nhập" where a logged-in user sees "Hồ sơ"
    if(a.classList.contains('account-link')){a.textContent=account?'Hồ sơ':'Đăng nhập';a.hash=account?'#tai-khoan':'#dang-nhap';}
    if(a.hash===activeNav)a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  window.scrollTo(0,0);
}
byId('search').onsubmit=e=>{e.preventDefault();location.hash='catalog?q='+encodeURIComponent(byId('keyword').value.trim());};
(async()=>{
  try{account=await api('sessions');}catch(e){if(e.status!==401)tell(e.message);}
  window.addEventListener('hashchange',render);await render();
})();
