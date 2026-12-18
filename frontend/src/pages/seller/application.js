async function mailPreviews(page,shop) {
  const list=await api('shop/admin/mail-templates');
  managementHeading(page,'Email thông báo · Bản xem trước',shop?shop.name+' • Mẫu email duyệt shop':'Mẫu email');
  for(const m of (shop?list.filter(template=>template.code==='STORE_APPROVED'):list)){
    const c=card();
    c.append(el('h2','',m.subject),el('p','',m.body));
    page.append(c);
  }
}

async function sellerApplicationPage(page){
  if(role()!=='seller'){redirect('#quan-ly');return;}
  const {shops}=await api('shop/workspace');
  const shop=shops[0];
  if(!shop||shop.status==='ACTIVE'){redirect('#quan-ly');return;}
  const revise=shop.status==='SUSPENDED';
  page.className='live-registration auth-paper';
  const panel=el('section','registration-panel');
  panel.append(el('h2','',revise?'Hồ sơ cần bổ sung':'Hồ sơ đang chờ duyệt'),
    el('p','auth-description','Yêu cầu SHOP-'+String(shop.store_id).padStart(4,'0')+' • '+shopStatus(shop)),
    el('p',revise?'auth-role-notice application-revision':'auth-role-notice',
      revise?'Lý do của Admin: '+(shop.review_reason||'Vui lòng cập nhật thông tin cửa hàng.'):
        'Admin đang xem xét hồ sơ. Bạn nhận được email khi có kết quả.'));
  const signOut=button('Đăng xuất',async()=>{
    await api('sessions','DELETE');account=null;nextAfterLogin=null;redirect('#dang-nhap');
  });
  if(revise){
    const fields=[field('name','Tên shop','text',shop.name),field('phone','Điện thoại','tel',shop.phone),
      field('address','Địa chỉ shop','text',shop.store_address)];
    // The API puts a sent-back shop into the review queue again (PENDING) when its seller saves the profile
    const form=submitForm(fields,'Gửi lại hồ sơ',async data=>{
      await api('shop/store-profile','PUT',data);
      await render();
      tell('Đã gửi lại hồ sơ. Admin sẽ xem xét.');
    });
    groupRegistrationFields(form,fields);
    form.append(signOut);
    panel.append(form);
  }else{
    const details=el('section','registration-fields');
    details.append(el('h3','',shop.name),el('p','store-catalog-note',[account.name,account.email].filter(Boolean).join(' • ')),
      el('p','store-catalog-note',shop.store_address));
    details.append(row(button('Kiểm tra trạng thái',async()=>{
      const {shops}=await api('shop/workspace');
      const current=shops.find(item=>item.store_id===shop.store_id);
      if(current?.status==='PENDING'){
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
