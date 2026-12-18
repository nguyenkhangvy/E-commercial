'use strict';

async function walletPage(page){
  const wallet=await api('shop/wallet');
  page.classList.add('buyer-wallet');
  page.append(title('Ví UniGear'),el('p','store-catalog-note','Dùng để thanh toán mọi đơn hàng trên UniGear.'));
  const now=new Date();
  const monthPaid=wallet.entries.reduce((total,entry)=>{
    const when=new Date(entry.created_at);
    return entry.type==='PAYMENT'&&when.getFullYear()===now.getFullYear()&&when.getMonth()===now.getMonth()
      ? total-Number(entry.amount) : total;
  },0);
  const balances=el('div','live-columns wallet-balances');
  for(const [label,amount] of [['Số dư khả dụng',wallet.balance],['Đã thanh toán tháng này',monthPaid]]){
    const summary=card();
    summary.append(el('p','',label),el('strong','design-wallet-amount',currency(amount)));
    balances.append(summary);
  }
  if(wallet.pending!=null){
    const pending=card();
    pending.append(el('p','','Đang chờ'),el('strong','design-wallet-amount',currency(wallet.pending)));
    balances.insertBefore(pending,balances.lastElementChild);
  }
  page.append(balances,el('h2','','Lịch sử giao dịch'));
  let balanceAfter=Number(wallet.balance);
  const entries=wallet.entries.map(entry=>{
    const item={...entry,balanceAfter};
    balanceAfter-=Number(entry.amount);
    return item;
  });
  if(entries.length){
    page.append(managementTable(entries,[
      ['Giao dịch',entry=>entry.order_id?link('Đơn UG'+entry.order_id,'#order/'+entry.order_id):date(entry.created_at)],
      ['Loại',entry=>entry.type==='ADMIN_ADJUST'?(Number(entry.amount)>0?'Nạp tiền':'Trừ tiền'):labels[entry.type]||entry.type],
      ['Số tiền',entry=>(Number(entry.amount)>0?'+':'')+currency(entry.amount)],
      ['Số dư sau',entry=>currency(entry.balanceAfter)]
    ],[],null,false));
  }else page.append(el('p','','Chưa có giao dịch.'));
  page.append(link('Tiếp tục mua sắm','#catalog','design-action primary wallet-continue'));
}
async function addressesPage(page,selectedId) {
  const list=await api('shop/addresses');
  const selected=list.find(address=>String(address.address_id)===selectedId);
  page.append(title('Sổ địa chỉ'));
  if(list.length){
    page.append(managementTable(list,[
      ['Người nhận',()=>[account.name,account.phone].filter(Boolean).join(' · ')],
      ['Địa chỉ',address=>[address.detail,address.ward,address.district,address.province].join(', ')],
      ['Mặc định',address=>address.is_default?'✓':''],
      ['Thao tác',address=>link('Sửa','#dia-chi?id='+address.address_id)]
    ],[],null,false));
  }else page.append(el('p','','Chưa có địa chỉ nhận hàng.'));
  const fields=[field('province','Tỉnh / Thành phố','text',selected?.province||''),
    field('district','Quận / Huyện','text',selected?.district||''),
    field('ward','Phường / Xã','text',selected?.ward||''),
    field('detail','Số nhà, tên đường','text',selected?.detail||'')];
  const form=submitForm(fields,'Lưu địa chỉ',async data=>{
    const {province,district,ward,detail}=data;
    await api(selected?'shop/addresses/'+selected.address_id:'shop/addresses',selected?'PUT':'POST',{province,district,ward,detail});
    if(selected) redirect('#dia-chi');
    else await render();
  });
  const formGrid=el('div','registration-grid');
  formGrid.append(...fields);form.prepend(formGrid);
  const editor=card();
  editor.append(el('h2','',selected?'Sửa địa chỉ':'Thêm địa chỉ mới'),form);
  if(selected){
    const actions=el('div','store-actions address-actions');
    if(!selected.is_default) actions.append(button('Đặt làm mặc định',async()=>{
      await api('shop/addresses/'+selected.address_id+'/default','PUT',{});
      await render();
    }));
    actions.append(button('Xóa địa chỉ',()=>confirmRemoval(page,{
      title:selected.label?'Xóa địa chỉ '+selected.label+'?':'Xóa địa chỉ này?',
      detail:[selected.recipient_name||account.name,[selected.detail,selected.ward,selected.district,selected.province].filter(Boolean).join(', ')].filter(Boolean).join(' • '),
      warning:'Các đơn hàng đã đặt không bị ảnh hưởng.',
      confirmLabel:'Xóa địa chỉ',
      cancelLabel:'Giữ địa chỉ',
      remove:async()=>{
        await api('shop/addresses/'+selected.address_id,'DELETE');
        const remaining=list.filter(address=>address.address_id!==selected.address_id);
        const notice=el('p','receipt-notice removal-receipt',
          (selected.label?'Địa chỉ '+selected.label:'Địa chỉ đã chọn')+' đã được xóa.');
        notice.setAttribute('role','status');
        page.replaceChildren(title('Đã xóa địa chỉ'),notice);
        if(remaining.length)page.append(managementTable(remaining,[
          ['Người nhận',address=>[address.recipient_name||account.name,address.phone||account.phone].filter(Boolean).join(' • ')],
          ['Địa chỉ',address=>[address.detail,address.ward,address.district,address.province].filter(Boolean).join(', ')]
        ],[],null,false));
        else page.append(el('p','','Chưa có địa chỉ nhận hàng.'));
        page.append(sellerActions(link('Quản lý địa chỉ','#dia-chi',primary),link('Về hồ sơ','#tai-khoan')));
        document.title='Đã xóa địa chỉ | UniGear';
        page.querySelector('h1').tabIndex=-1;
        page.querySelector('h1').focus();
      }
    })),link('Thêm địa chỉ khác','#dia-chi'));
    editor.append(actions);
  }
  page.append(editor,link('Về hồ sơ','#tai-khoan'));
}
