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
