'use strict';

async function workspace(page,section,query) {
  if(role()==='customer'){redirect('#tai-khoan');return;}
  const admin=role()==='admin',data=await api('shop/workspace'),side=el('aside','workspace-sidebar'),main=el('div','workspace-content'),nav=el('nav');
  const shop=data.shops[0];
  if(!admin&&!shop?.restriction&&['PENDING','SUSPENDED'].includes(shop?.status)){
    redirect('#ho-so-mo-shop');
    return;
  }
  page.className='workspace management-workspace'+(admin?' admin-workspace':' seller-workspace');side.append(link('UniGear','#san-pham','auth-brand'),el('small','',admin?'ADMIN CONSOLE':'SELLER CENTER'),nav);page.append(side,main);
  nav.id='workspace-navigation';
  const menu=button('Menu',()=>{
    menu.setAttribute('aria-expanded',String(side.classList.toggle('workspace-menu-open')));
  });
  menu.classList.add('workspace-menu-toggle');
  menu.setAttribute('aria-expanded','false');
  menu.setAttribute('aria-controls',nav.id);
  nav.before(menu);
  const items=[['','Tổng quan'],['san-pham','Sản phẩm'],['don-hang','Đơn hàng'],['vi','Ví và giao dịch']];
  if(admin)items.splice(1,items.length,
    ['tai-khoan','Tài khoản'],['cua-hang','Cửa hàng'],['san-pham','Sản phẩm'],['don-hang','Đơn hàng'],
    ['khieu-nai','Khiếu nại'],['vi','Ví demo'],['danh-muc','Danh mục'],['nhat-ky','Audit log']);else items.push(['tin-nhan','Tin nhắn'],['ho-so','Hồ sơ shop']);
  if(!admin)items[3][1]='Ví & giao dịch';
  const activeSection=section==='tao-tai-khoan'&&query.get('role')==='seller'?'cua-hang':({'sua-san-pham':'san-pham','luu-tru':'san-pham','diem-sao':'san-pham','hoi-thoai':'khieu-nai','tao-tai-khoan':'tai-khoan','email':'cua-hang','chi-tiet-cua-hang':'cua-hang','chi-tiet-tai-khoan':'tai-khoan'})[section]||section||'';
  for(const [slug,name] of items){const a=link(name,slug==='tin-nhan'?'#tin-nhan':'#quan-ly'+(slug?'/'+slug:''));if(activeSection===slug)a.setAttribute('aria-current','page');nav.append(a);}
  nav.append(button('Đăng xuất',async()=>{await api('sessions','DELETE');account=null;walletReceipt=null;nextAfterLogin=null;redirect('#bat-dau');}));
  const topbar=el('header');
  topbar.append(el('b','',admin?'Quản trị UniGear':shop?shop.name+' / '+(shop.status==='ACTIVE'&&!shop.restriction?'Shop đang hoạt động':shopStatus(shop)):'Cửa hàng'));
  const profileActions=el('div','workspace-profile-actions');
  if(!admin)profileActions.append(el('span','seller-role-badge','SELLER • Vai trò cố định'));
  profileActions.append(link('Hồ sơ',sellerProfile));
  topbar.append(profileActions);main.append(topbar);
  if(admin&&section!=='cua-hang'&&section!=='chi-tiet-cua-hang'){
    await adminWorkspace(main,data,section,query);
    return;
  }
  if(!admin&&section==='ho-so-ca-nhan'){await sellerProfilePage(main,query);return;}
  if(!admin&&section==='ho-so'&&shop){await sellerProfilePage(main,query,shop);return;}
  if(!admin&&section==='san-pham'){await sellerProductsPage(main,data,query);return;}
  if(!admin&&section==='don-hang'){await sellerOrderPage(main,query);return;}
  if(!admin&&section==='vi'){await sellerWalletPage(main);return;}

  if(section==='sua-san-pham'){await sellerProductDetail(main,data,query.get('product'),query);return;}
  if(section==='tin-nhan'){await inbox(main,query.get('room'),query.get('recipient'));return;}
  if(section==='luu-tru'){await archivedProducts(main);return;}
  if(section==='diem-sao'){await sellerRatings(main,query.get('product'),query.get('variant'));return;}
  if(admin&&section==='cua-hang'){
    const pending=query.get('status')==='pending';
    const queue=data.shops.filter(shop=>shop.status==='PENDING');
    const owners=new Map(data.accounts.map(owner=>[String(owner.user_id),owner]));
    const stores=(pending?queue:data.shops).map(shop=>{
      const owner=owners.get(String(shop.owner_id));
      return {...shop,code:'SHOP-'+String(shop.store_id).padStart(4,'0'),
        owner:owner?.full_name||'',email:owner?.email||'',displayStatus:shop.restriction?'Đã duyệt':shopStatus(shop),activity:shop.restriction?shopStatus(shop):shop.status==='ACTIVE'?'Đang bán':'Chưa mở bán'};
    });
    sellerHeading(main,pending?'Hồ sơ mở shop chờ duyệt':'Quản lý cửa hàng','Quản lý hồ sơ, xét duyệt và trạng thái cửa hàng');
    main.append(
      sellerActions(link(pending?'Tất cả cửa hàng':'Hồ sơ chờ duyệt ('+queue.length+')',
        '#quan-ly/cua-hang'+(pending?'':'?status=pending'),pending?'design-action':primary)),
      managementTable(stores,[
        ['Cửa hàng',shop=>shop.name],['Chủ shop',shop=>shop.owner||'—'],
        ['Duyệt',shop=>shop.displayStatus],['Hoạt động',shop=>shop.activity],['Tỉnh/thành',shop=>shop.province||'—'],['Ngành hàng',shop=>shop.category||'—'],
        ['Thao tác',shop=>link('Xem hồ sơ',
          '#quan-ly/chi-tiet-cua-hang?id='+shop.store_id+(pending?'&from=pending':''),'design-action seller-table-action')]
      ],pending?[]:[['displayStatus','Trạng thái duyệt'],['activity','Hoạt động'],['province','Tỉnh/thành'],['category','Ngành hàng']],pending?null:'unigear-admin-shops:'+account.id,
      true,{
        placeholder:'Tên shop, chủ shop, email hoặc mã hồ sơ',
        action:link('Tạo Seller / cửa hàng','#quan-ly/tao-tai-khoan?role=seller',primary),
        sorts:[['name','Tên cửa hàng • A → Z'],['name-desc','Tên cửa hàng • Z → A']],
        secondarySorts:[['new','Mã hồ sơ • Giảm dần'],['old','Mã hồ sơ • Tăng dần']],
        sort:(a,b,key,secondary)=>{
          const nameOrder=a.name.localeCompare(b.name,'vi');
          return (key==='name-desc'?-nameOrder:nameOrder)||
            (secondary==='old'?a.store_id-b.store_id:b.store_id-a.store_id);
        }
      }));
    return;
  }
  if(admin&&section==='chi-tiet-cua-hang'){
    await adminShopDetail(main,data,query);
    return;
  }
  const lines=await api('shop/orders'),orders=new Map(),days=new Map(),best=new Map();
  for(const l of lines){
    const o=orders.get(l.order_id)||{...l,total:Number(l.shipping_fee)-Number(l.discount)};o.total+=lineTotal(l);orders.set(l.order_id,o);
    if(l.status==='DELIVERED')best.set(l.name,(best.get(l.name)||0)+l.quantity);
  }
  let paid=0,pending=0,held=0;
  for(const o of orders.values()){paid+=o.total;if(!['CANCELLED','DELIVERED'].includes(o.status))held+=o.total;if(o.status==='PENDING')pending++;
    const day=new Date(o.created_at).toLocaleDateString('vi-VN');days.set(day,(days.get(day)||0)+o.total);}
  sellerHeading(main,'Tổng quan shop',[shop?.name,'Hôm nay, '+new Date().toLocaleDateString('vi-VN'),'Tiền DEMO_VND'].filter(Boolean).join(' • '));
  const metrics=el('div','workspace-metrics');main.append(metrics);
  const wallet=await api('shop/wallet');
  const kpis=[['Đơn mới',pending],['Thanh toán từ khách',currency(paid)],['Ví đang chờ',currency(held)],['Ví khả dụng',currency(wallet.balance)]];
  const metricNotes=['Cần xác nhận','Giá trị đã thu qua ví','Chờ xác nhận nhận hàng','Tiền demo đã mở'];
  for(const [index,[k,v]] of kpis.entries()){
    const c=card();c.append(el('small','',k),el('strong','',String(v)));
    if(index===1||index===3)c.classList.add('desktop-workspace-metric');
    c.append(el('small','seller-metric-note',metricNotes[index]));
    metrics.append(c);
  }
  if(shop&&shop.status!=='ACTIVE'){
    main.append(el('p','rating-notice','Trạng thái cửa hàng: '+shopStatus(shop)));
  }
  const tasks=card(), pendingProducts=data.products.filter(p=>p.status==='PENDING').length;
  tasks.append(el('h2','','Cần xử lý'));
  tasks.append(el('p','store-catalog-note',pendingProducts+' sản phẩm chờ duyệt • '+pending+' đơn chờ xác nhận'),
    link('Xử lý đơn mới',sellerOrders+'?tab=pending',primary));
  tasks.classList.add('desktop-workspace-queue');
  main.append(tasks);
  const top=card(), list=el('ol','seller-best-products');
  top.classList.add('seller-overview-top','desktop-workspace-queue');
  top.append(el('h2','','Top 3 sản phẩm bán chạy của shop'),el('p','store-catalog-note','Xếp theo số lượng đã giao'));
  for(const [name,qty] of [...best].sort((a,b)=>b[1]-a[1]).slice(0,3)){
    const item=el('li');
    item.append(el('span','',name),el('span','',qty+' sản phẩm'));
    list.append(item);
  }
  top.append(best.size?list:el('p','','Chưa có sản phẩm đã giao.'));
  main.append(top);
  const activity=salesActivity(days,currency,undefined,true);
  activity.classList.add('desktop-workspace-queue');
  main.append(activity,tabletWorkQueue([...orders.values()].filter(order=>['PENDING','CONFIRMED'].includes(order.status)).map(order=>({
    name:'UG'+order.order_id+' • '+(order.recipient_name||'—'),
    status:order.status,url:sellerOrderUrl(order.order_id)
  }))));
}
